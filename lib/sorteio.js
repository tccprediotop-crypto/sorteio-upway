import { Redis } from '@upstash/redis';

// Quantidade de brindes (pode ser alterada pela variável de ambiente TOTAL_BRINDES)
export const TOTAL_BRINDES = Number(process.env.TOTAL_BRINDES || 10);

const KEYS = {
  status: 'sorteio:status',             // 'fechado' | 'aberto'
  resultados: 'sorteio:resultados',     // hash deviceId -> 'ganhou' | 'perdeu'
  participantes: 'sorteio:participantes', // contador atômico
};

// A integração Upstash da Vercel pode criar as variáveis com nomes diferentes
// (às vezes com um prefixo, ex.: STORAGE_KV_REST_API_URL). Procura todas.
function acharVariavel(sufixos) {
  for (const sufixo of sufixos) {
    if (process.env[sufixo]) return process.env[sufixo];
  }
  for (const [nome, valor] of Object.entries(process.env)) {
    if (valor && sufixos.some((s) => nome.endsWith('_' + s))) return valor;
  }
  return undefined;
}
const REDIS_URL = acharVariavel(['UPSTASH_REDIS_REST_URL', 'KV_REST_API_URL']);
const REDIS_TOKEN = acharVariavel(['UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_TOKEN']);

export const bancoConfigurado = Boolean(REDIS_URL && REDIS_TOKEN);

const redis = new Redis({ url: REDIS_URL || 'https://nao-configurado', token: REDIS_TOKEN || 'x' });

// Script Lua: roda inteiro de forma atômica dentro do Redis.
// Nenhum outro acesso consegue "furar a fila" no meio dele, então
// mesmo com 100 pessoas no mesmo milissegundo, só TOTAL_BRINDES ganham.
const SCRIPT_PARTICIPAR = `
local existente = redis.call('HGET', KEYS[2], ARGV[1])
if existente then return existente end
if redis.call('GET', KEYS[1]) ~= 'aberto' then return 'fechado' end
local n = redis.call('INCR', KEYS[3])
local r = 'perdeu'
if n <= tonumber(ARGV[2]) then r = 'ganhou' end
redis.call('HSET', KEYS[2], ARGV[1], r)
return r
`;

export async function participar(deviceId) {
  return redis.eval(
    SCRIPT_PARTICIPAR,
    [KEYS.status, KEYS.resultados, KEYS.participantes],
    [deviceId, String(TOTAL_BRINDES)]
  );
}

export async function lerStatus() {
  const [status, participantes] = await Promise.all([
    redis.get(KEYS.status),
    redis.get(KEYS.participantes),
  ]);
  const total = Number(participantes || 0);
  return {
    status: status === 'aberto' ? 'aberto' : 'fechado',
    participantes: total,
    ganhadores: Math.min(total, TOTAL_BRINDES),
    totalBrindes: TOTAL_BRINDES,
  };
}

export async function abrir() {
  await redis.set(KEYS.status, 'aberto');
}

export async function resetar() {
  await redis.del(KEYS.resultados, KEYS.participantes);
  await redis.set(KEYS.status, 'fechado');
}
