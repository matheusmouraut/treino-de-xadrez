// Aplica o que está nesta pasta no projeto da nuvem: `node supabase/nuvem.mjs`, com o CLI já
// conectado. Pede SUPABASE_DB_PASSWORD, que fica no .env. Não use `supabase link`: com a ligação,
// o Supabase local passa a baixar as versões da nuvem.
import { execSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ts from 'typescript';

const { config, error } = ts.readConfigFile('supabase/config.jsonc', (p) => ts.sys.readFile(p));
if (error) throw new Error('config.jsonc não abriu');
const projeto = config.remotes.nuvem.project_id;
// O plano grátis recusa texto de e-mail próprio enquanto não houver serviço de e-mail.
if (config.remotes.nuvem.auth.email.enabled === false) delete config.auth.email.template;

const pasta = mkdtempSync(join(tmpdir(), 'xadrez-nuvem-'));
const rodar = (comando) => execSync(`supabase ${comando} --yes`, { stdio: 'inherit' });
try {
  cpSync('supabase', join(pasta, 'supabase'), {
    recursive: true,
    filter: (de) => !/[\\/](\.temp|\.branches|config\.jsonc)/.test(de),
  });
  writeFileSync(join(pasta, 'supabase', 'config.jsonc'), JSON.stringify(config, null, 2));
  rodar(`db push --remote=${projeto} --workdir "${pasta}"`);
  rodar(`config push --remote=${projeto} --workdir "${pasta}"`);
  // A função importa o núcleo, que está fora de supabase/: sai da pasta de verdade.
  rodar(`functions deploy sala --project-ref ${projeto} --use-api --no-verify-jwt`);
} finally {
  rmSync(pasta, { recursive: true, force: true });
}
