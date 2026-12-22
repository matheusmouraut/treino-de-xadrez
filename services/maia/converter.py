"""Converte o Maia-3 de 5M para ONNX, para rodar no navegador.

Uso: python converter.py <pasta do repositório maia3> <maia3-5m.pt> <saida.onnx>

Os pesos são guardados em 16 bits, com conversão para 32 na carga: metade do
tamanho, a mesma velocidade e diferença desprezível nas probabilidades.
"""

import math
import sys
from types import SimpleNamespace

import numpy as np
import onnx
import torch
from onnx import TensorProto, helper, numpy_helper


def carregar(repositorio: str, pesos: str) -> torch.nn.Module:
    sys.path.insert(0, repositorio)
    from maia3.model_registry import apply_model_config, resolve_model_spec
    from maia3.models import MAIA3Model

    cfg = SimpleNamespace(
        dim_emb=128,
        dropout=0.0,
        use_gab=True,
        use_rms_norm=True,
        omit_qkv_biases=True,
        activation="gelu",
        use_relative_bias=False,
        use_absolute_pe=False,
        history=8,
        include_time_info=False,
    )
    apply_model_config(cfg, resolve_model_spec("maia3-5m"))
    modelo = MAIA3Model(cfg)
    salvo = torch.load(pesos, map_location="cpu", weights_only=True)
    salvo = salvo.get("model_state_dict", salvo)
    modelo.load_state_dict({k.replace("smolgen", "gab"): v for k, v in salvo.items()})
    return modelo.eval()


class Atencao(torch.nn.Module):
    """A mesma conta do MultiheadAttention do PyTorch, que não aceita lote variável na exportação."""

    def __init__(self, original: torch.nn.MultiheadAttention):
        super().__init__()
        self.cabecas = original.num_heads
        self.entrada = original.in_proj_weight
        self.saida = original.out_proj

    def forward(self, query, key, value, need_weights=False, attn_mask=None, **_):
        _, casas, largura = query.shape
        parte = largura // self.cabecas
        q, k, v = (
            t.reshape(-1, casas, self.cabecas, parte).transpose(1, 2)
            for t in torch.nn.functional.linear(query, self.entrada).chunk(3, dim=-1)
        )
        pesos = q @ k.transpose(-1, -2) / math.sqrt(parte)
        pesos = pesos + attn_mask.reshape(-1, self.cabecas, casas, casas)
        x = (pesos.softmax(-1) @ v).transpose(1, 2).reshape(-1, casas, largura)
        return self.saida(x), None


class ParaNavegador(torch.nn.Module):
    """Expõe só o que o app usa: lances e resultado previsto."""

    def __init__(self, modelo: torch.nn.Module):
        super().__init__()
        self.m = modelo
        for bloco in modelo.transformer.layers:
            bloco.self_attn.mha = Atencao(bloco.self_attn.mha)

    def forward(self, casas, rating, rating_rival):
        m = self.m
        ratings = [
            m.interpolate_elo(r).unsqueeze(1).expand(-1, 64, -1) for r in (rating, rating_rival)
        ]
        x = m.transformer(m.token_projection(torch.cat([casas, *ratings], dim=-1)))
        origem, destino = m.proj_sq_from(x), m.proj_sq_to(x)
        raiz = math.sqrt(m.cfg.head_hid_dim)
        base = origem @ destino.transpose(1, 2) / raiz
        promocao = (
            base[:, 48:56, 56:64, None] + (m.promo_bias_proj(destino[:, 56:64]) * raiz)[:, None]
        )
        lances = torch.cat([base.flatten(1), promocao.flatten(1)], dim=1)
        media = m.last_ln(x.mean(dim=1))
        return lances, m.fc_value(torch.relu(m.fc_value_hid(media)))


def reduzir(modelo: onnx.ModelProto) -> onnx.ModelProto:
    conversoes = []
    for peso in modelo.graph.initializer:
        if peso.data_type != TensorProto.FLOAT or np.prod(peso.dims) < 256:
            continue
        nome = peso.name
        menor = numpy_helper.from_array(
            numpy_helper.to_array(peso).astype(np.float16), nome + "_16"
        )
        peso.CopyFrom(menor)
        conversoes.append(helper.make_node("Cast", [nome + "_16"], [nome], to=TensorProto.FLOAT))
    nos = conversoes + list(modelo.graph.node)
    del modelo.graph.node[:]
    modelo.graph.node.extend(nos)
    del modelo.graph.value_info[:]
    # O exportador grava caminhos da máquina e trechos de código em cada nó.
    del modelo.metadata_props[:]
    del modelo.graph.metadata_props[:]
    for parte in (*modelo.graph.node, *modelo.graph.initializer, *modelo.graph.input):
        del parte.metadata_props[:]
        parte.doc_string = ""
    return modelo


def main() -> None:
    repositorio, pesos, saida = sys.argv[1:4]
    modelo = ParaNavegador(carregar(repositorio, pesos)).eval()
    exemplo = (
        torch.zeros(2, 64, 96),
        torch.tensor([1200.0, 1500.0]),
        torch.tensor([1200.0, 1500.0]),
    )
    lote = torch.export.Dim("lote", min=1, max=512)
    programa = torch.onnx.export(
        modelo,
        exemplo,
        dynamo=True,
        opset_version=18,
        input_names=["casas", "rating", "rating_rival"],
        output_names=["lances", "resultado"],
        dynamic_shapes=({0: lote}, {0: lote}, {0: lote}),
    )
    pronto = reduzir(programa.model_proto)
    onnx.checker.check_model(pronto)
    onnx.save(pronto, saida)


if __name__ == "__main__":
    main()
