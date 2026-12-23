import { expect, test } from '@playwright/test';
import { auditar, entrar, gravar, tocar } from './apoio.ts';

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`pratica o repertório contra respostas de verdade em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    // Uma linha curta: qualquer que seja a segunda resposta do rival, o treino acaba logo.
    await gravar(page, 'linhas', {
      id: 'minha-teste',
      cor: 'white',
      nome: 'Teste',
      lances: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'],
      anotacao: '',
      criada: Date.now(),
    });
    // O sorteio fica sempre com a resposta mais jogada.
    await page.addInitScript(() => (Math.random = () => 0));
    await page.goto('/#/estudar/repertorio');
    await page.reload();
    await page.getByRole('link', { name: /Praticar contra/ }).click();
    await expect(page.getByText('Qual é a sua resposta?')).toBeVisible();
    await expect(page.getByLabel('Rating dos jogadores')).toBeVisible();
    await tocar(page, 'd2', 'd4');
    await expect(page.getByText(/d4 não é o que o seu repertório pede/)).toBeVisible();
    await page.getByRole('button', { name: 'Mostrar o lance' }).click();
    await auditar(page, `praticar em ${largura}`);
    await tocar(page, 'e2', 'e4');
    await expect(page.getByText(/O rival jogou e5, como \d+% dos jogadores/)).toBeVisible();
    await tocar(page, 'g1', 'f3');
    await expect(page.getByText(/O rival jogou Cc6/)).toBeVisible();
    await tocar(page, 'f1', 'c4');
    await expect(page.getByText('Seu repertório não responde a este lance.')).toBeVisible();
    await expect(page.getByText('2 lances lembrados de primeira, 1 errado.')).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `capturas/praticar-${largura}.png`, fullPage: true });
    await auditar(page, `fim da prática em ${largura}`);
    await expect(page.getByRole('link', { name: 'Montar a minha resposta' })).toBeVisible();
    await page.getByRole('button', { name: 'Seguir contra um bot' }).click();
    await expect(page).toHaveURL(/#\/partida\//);
  });
}
