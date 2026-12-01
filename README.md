# Gateway de Pagamentos 💳

Microsserviço de ingestão de pagamentos em **Node.js + TypeScript**, organizado em
**Clean Architecture**. A API recebe a transação, garante **idempotência no Redis** e
publica o evento no **Apache Kafka** para processamento assíncrono, com
**observabilidade** via OpenTelemetry (traces) e Prometheus (métricas).

Projeto de estudo de arquitetura de sistemas distribuídos.

## 🛠️ Tecnologias

| Tecnologia | Uso no projeto |
| :--- | :--- |
| **Node.js + TypeScript** | Código da aplicação, com `strict` ligado |
| **Express** e **Fastify** | Servidor HTTP com o caso de uso (`main.ts`) e API de ingestão em cluster (`api/server.ts`) |
| **Apache Kafka** (kafkajs) | Publicação dos eventos de pagamento, com produtor idempotente |
| **Redis** (ioredis) | Barreira de idempotência com `SET ... NX EX` |
| **OpenTelemetry** | Traces HTTP e Kafka exportados via OTLP (Jaeger, Grafana Tempo etc.) |
| **Prometheus** (prom-client) | Contador de requisições exposto em `/metrics` |
| **Docker Compose** | Kafka, Zookeeper, Redis, Postgres e a API |

## 📐 Arquitetura

```
src/
├── domain/            # Entidade Transaction e contratos — sem dependências externas
├── application/       # Caso de uso ProcessPayment (idempotência + publicação no Kafka)
├── infrastructure/
│   ├── http/          # ExpressServer: /api/v1/payments, /health, /metrics
│   ├── cache/         # RedisClient (implementa CacheProvider)
│   ├── messaging/     # KafkaProducer (implementa QueueProvider)
│   └── monitoring/    # Logger, métricas Prometheus e tracing OpenTelemetry
├── api/server.ts      # API de ingestão em Fastify, um processo por núcleo (node:cluster)
└── main.ts            # Composição das dependências e início do servidor Express
```

O caso de uso depende só das interfaces `QueueProvider` e `CacheProvider`; Kafka e
Redis entram pela camada de infraestrutura, o que permite trocar ou simular cada um
nos testes.

### Fluxo de um pagamento

1. `POST /api/v1/payments` com `accountId`, `amount` e `type` (`DEBIT` ou `CREDIT`).
2. O caso de uso grava a chave de idempotência no Redis com `NX` e expiração de 5 s.
   Se a chave já existe, a transação é rejeitada (`409`).
3. A transação aprovada é publicada no tópico `payments-ledger-topic`; a API responde `202 Accepted`.
4. Se o Kafka falhar, a chave é removida para o cliente poder reenviar.

## 🚀 Como executar

Pré-requisitos: [Node.js 22+](https://nodejs.org) e [Docker](https://docker.com).

```bash
git clone https://github.com/hernani73/gatewaypagamentos.git
cd gatewaypagamentos
cp .env.example .env

# Infraestrutura + API de ingestão (Fastify) em containers
docker compose up -d --build

# Ou, para rodar o servidor Express localmente com a infraestrutura do Compose:
npm install
npm start
```

Teste rápido:

```bash
curl -X POST http://localhost:3000/api/v1/payments \
  -H "Content-Type: application/json" \
  -d '{"accountId":"acc-1","amount":150,"type":"DEBIT"}'
```

Para ver os traces, aponte `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` para um coletor
OTLP, por exemplo o Jaeger (`jaegertracing/all-in-one`, porta 4318).

## 🗺️ Próximos passos

- [ ] Worker consumidor do Kafka que grava o razão (ledger) no Postgres — o banco já
      está no `docker-compose.yml`, reservado para ele
- [ ] Unificar as duas portas de entrada HTTP (Express e Fastify) em uma só
- [ ] Testes unitários do caso de uso com `QueueProvider` e `CacheProvider` simulados

## 📄 Licença

[MIT](LICENSE)
