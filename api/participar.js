import { participar } from '../lib/sorteio.js';

const ID_VALIDO = /^[A-Za-z0-9_-]{8,64}$/;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  // Só POST: assim prévias de link (que fazem GET) nunca gastam uma vaga
  if (req.method !== 'POST') {
    return res.status(405).json({ erro: 'Método não permitido' });
  }

  const deviceId = req.body && req.body.deviceId;
  if (typeof deviceId !== 'string' || !ID_VALIDO.test(deviceId)) {
    return res.status(400).json({ erro: 'Identificador inválido' });
  }

  try {
    const resultado = await participar(deviceId);
    // resultado: 'ganhou' | 'perdeu' | 'fechado'
    return res.status(200).json({ resultado });
  } catch (e) {
    console.error('Erro ao participar:', e);
    return res.status(500).json({ erro: 'Erro no servidor' });
  }
}
