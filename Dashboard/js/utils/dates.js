/**
 * @file Contém funções utilitárias para manipulação e validação de datas.
 * @version 1.0 - Versão inicial com a função parseDateSafely.
 */

/**
 * Converte uma string de data no formato "YYYY-MM-DD" para um objeto Date em UTC.
 * Esta função é central para garantir que todas as datas sejam tratadas de forma consistente,
 * sem a influência do fuso horário do navegador do cliente.
 *
 * @param {string} dateString - A string da data a ser convertida.
 * @returns {Date} Um objeto Date representando a data em UTC, ou um objeto Date inválido
 * se a string de entrada for nula, mal formatada ou inválida.
 */
export function parseDateSafely(dateString) {
    // Valida se a entrada é uma string e se corresponde ao formato esperado (YYYY-MM-DD).
    // A expressão regular /^d{4}-d{2}-d{2}$/ garante que o formato seja estritamente seguido.
    if (!dateString || typeof dateString !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
        return new Date('invalid'); // Retorna um objeto Date inválido para tratamento de erro.
    }

    // Divide a string em partes (ano, mês, dia) e as converte para números.
    const parts = dateString.split('-').map(Number);

    // Cria a data usando Date.UTC para evitar problemas de fuso horário.
    // O mês em JavaScript é baseado em zero (0 = Janeiro, 11 = Dezembro), por isso subtraímos 1.
    return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
}
