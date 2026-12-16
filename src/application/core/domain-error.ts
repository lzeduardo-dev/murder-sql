// Erro de regra de negócio: a mensagem pode ser mostrada ao cliente.
// Qualquer outro erro vira 500 nos controllers, sem expor detalhes internos.
export class DomainError extends Error {}
