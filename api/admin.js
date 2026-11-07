import { timingSafeEqual } from 'node:crypto';
import { lerStatus, abrir, resetar } from '../lib/sorteio.js';

function senhaCorreta(recebida) {
  const esperada = process.env.ADMIN_SENHA;
  if (!esperada || typeof recebida !== 'string') return false;
  const a = Buffer.from(recebida);
  const b = Buffer.from(esperada);
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ erro: 'Método não permitido' });
  }

  const { senha, acao } = req.body || {};
  if (!senhaCorreta(senha)) {
    return res.status(401).json({ erro: 'Senha incorreta' });
  }

  try {
    if (acao === 'abrir') await abrir();
    else if (acao === 'resetar') await resetar();
    else if (acao !== 'status') {
      return res.status(400).json({ erro: 'Ação inválida' });
    }
    return res.status(200).json(await lerStatus());
  } catch (e) {
    console.error('Erro no painel:', e);
    return res.status(500).json({ erro: 'Erro no servidor' });
  }
}
