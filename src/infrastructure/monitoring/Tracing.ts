import { NodeSDK } from '@opentelemetry/sdk-node';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { KafkaJsInstrumentation } from '@opentelemetry/instrumentation-kafkajs';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';

// Exporta os traces via OTLP (padrão do OpenTelemetry). O Jaeger, o Grafana Tempo
// e outros coletores recebem OTLP diretamente na porta 4318.
const sdk = new NodeSDK({
  traceExporter: new OTLPTraceExporter({
    url: process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT || 'http://localhost:4318/v1/traces',
  }),
  instrumentations: [
    new HttpInstrumentation(),
    new KafkaJsInstrumentation(), // Garante que o trace_id vá nos headers do Kafka
  ],
});

export const initTracing = () => {
  sdk.start();
};
