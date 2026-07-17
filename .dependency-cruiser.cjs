/**
 * Regras arquiteturais automatizadas.
 *
 * Garantem, em tempo de CI/lint, que os princípios do Modular Monolith
 * não sejam violados por acidente:
 *   - Módulos só se enxergam pela API pública (contracts / index).
 *   - O domínio não conhece infraestrutura, HTTP nem ORM.
 *   - A direção de dependência entre camadas é sempre a mesma.
 */
module.exports = {
  forbidden: [
    {
      name: "no-cross-module-internals",
      comment:
        "Um módulo NUNCA pode importar internos de outro módulo. " +
        "Somente contracts/ (ou o index.ts público) é permitido.",
      severity: "error",
      from: { path: "^src/modules/([^/]+)/" },
      to: {
        path: "^src/modules/([^/]+)/(?:api|application|domain|infrastructure)/",
        pathNot: [
          // permite importar dentro do próprio módulo
          "^src/modules/$1/",
        ],
      },
    },
    {
      name: "domain-is-pure",
      comment:
        "A camada de domínio não pode depender de infraestrutura, framework " +
        "HTTP, ORM ou de qualquer detalhe técnico.",
      severity: "error",
      from: { path: "^src/modules/[^/]+/domain/" },
      to: {
        path: [
          "^src/modules/[^/]+/infrastructure/",
          "^src/modules/[^/]+/api/",
          "^src/platform/",
          "fastify",
          "drizzle-orm",
          "postgres",
          "pino",
        ],
      },
    },
    {
      name: "application-no-http",
      comment: "A camada de aplicação não pode depender de HTTP/Fastify nem da camada api.",
      severity: "error",
      from: { path: "^src/modules/[^/]+/application/" },
      to: { path: ["^src/modules/[^/]+/api/", "fastify"] },
    },
    {
      name: "no-orm-outside-infrastructure",
      comment:
        "Drizzle (drizzle-orm/postgres-js) só pode ser usado na camada de " +
        "infraestrutura (repositories/persistence) e na plataforma de database.",
      severity: "error",
      from: {
        pathNot: [
          "^src/modules/[^/]+/infrastructure/",
          "^src/platform/database/",
          "^scripts/",
          "^drizzle\\.config\\.ts$",
        ],
      },
      to: { path: ["drizzle-orm", "postgres"] },
    },
    {
      name: "platform-knows-no-module",
      comment: "A plataforma (infra compartilhada) não pode depender de nenhum módulo.",
      severity: "error",
      from: { path: "^src/platform/" },
      to: { path: "^src/modules/" },
    },
    {
      name: "kernel-is-standalone",
      comment: "O shared/kernel não pode depender de módulos, plataforma ou libs de I/O.",
      severity: "error",
      from: { path: "^src/shared/kernel/" },
      to: { path: ["^src/modules/", "^src/platform/", "fastify", "drizzle-orm", "postgres"] },
    },
    {
      name: "no-circular",
      comment: "Dependências circulares são proibidas.",
      severity: "error",
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
  },
};
