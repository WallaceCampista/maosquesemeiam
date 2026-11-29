// Troque a versão sempre que mudar a lista de arquivos abaixo:
// assim o navegador apaga o cache antigo e baixa tudo de novo.
const CACHE_NAME = 'maos-que-semeiam-v4';

const ARQUIVOS_LOCAIS = [
  './',
  './index.html',
  './main.js',
  './manifest.webmanifest',
  './img/comunidade.png',
  './img/cesta.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

// O CDN do Tailwind não envia cabeçalho CORS, então o cache.addAll falhava e o SW não instalava.
// Os arquivos de CDN são buscados em modo 'no-cors' e guardados com cache.put.
const ARQUIVOS_CDN = [
  'https://cdn.tailwindcss.com',
  'https://unpkg.com/vue@3/dist/vue.global.prod.js',
  'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;700&family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,600..800&display=swap'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => Promise.all([
      cache.addAll(ARQUIVOS_LOCAIS),
      ...ARQUIVOS_CDN.map((url) =>
        fetch(url, { mode: 'no-cors' }).then((resposta) => cache.put(url, resposta))
      )
    ]))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((chaves) =>
      Promise.all(chaves.map((k) => (k !== CACHE_NAME ? caches.delete(k) : undefined)))
    )
  );
  self.clients.claim();
});

// Guarda uma cópia da resposta no cache (só respostas válidas)
function guardarNoCache(requisicao, resposta) {
  if (resposta && (resposta.ok || resposta.type === 'opaque')) {
    const copia = resposta.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(requisicao, copia));
  }
  return resposta;
}

self.addEventListener('fetch', (event) => {
  const requisicao = event.request;
  const url = new URL(requisicao.url);

  if (requisicao.method !== 'GET' || !url.protocol.startsWith('http')) return;

  if (url.origin === self.location.origin) {
    // Arquivos do próprio site: rede primeiro (pega as alterações), cache quando estiver offline.
    event.respondWith(
      fetch(requisicao)
        .then((resposta) => guardarNoCache(requisicao, resposta))
        .catch(() =>
          caches.match(requisicao, { ignoreSearch: true }).then((emCache) =>
            emCache || (requisicao.mode === 'navigate' ? caches.match('./index.html') : Response.error())
          )
        )
    );
  } else {
    // CDN e fontes: cache primeiro; o que vier da rede é guardado para o modo offline.
    event.respondWith(
      caches.match(requisicao).then((emCache) =>
        emCache || fetch(requisicao).then((resposta) => guardarNoCache(requisicao, resposta))
      )
    );
  }
});
