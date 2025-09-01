/**
 * @file Renderiza o conteúdo da aba "Configurações Gerais".
 * @version 2.1 - Aprimorada a lógica de salvamento de exceções para notificar o usuário
 * sobre linhas inválidas que são ignoradas, eliminando a "validação silenciosa".
 * - Adicionada a importação do módulo de notificações.
 */

import { createCustomInput } from '../components/customInputs.js';
// [INÍCIO DA ALTERAÇÃO] Importa a função de notificação para fornecer feedback explícito.
import { showNotification } from '../ui/notifications.js';
// [FIM DA ALTERAÇÃO]

/**
 * Adiciona uma linha de exceção de horário na UI para as configurações gerais.
 * @param {HTMLElement} container - O elemento container para a lista de exceções.
 * @param {object} [exceptionData={}] - O objeto de exceção com data, start, end, desc.
 */
function addGeneralExceptionRow(container, exceptionData = {}) {
    const row = document.createElement('div');
    row.className = 'grid grid-cols-1 sm:grid-cols-5 gap-2 items-center';
    row.innerHTML = `
        <div class="sm:col-span-2" data-type="daterange"></div>
        <div data-type="time" data-time-type="start"></div>
        <div data-type="time" data-time-type="end"></div>
        <div class="flex items-center gap-2">
            <input type="text" value="${exceptionData.desc || ''}" placeholder="Ex: Feriado" class="desc-input bg-interactive border border-main rounded-md p-2 w-full text-white">
            <button type="button" class="remove-row-button text-red-500 hover:text-red-400 p-1 rounded-full flex items-center justify-center w-8 h-8 transition-all" title="Remover Exceção">&times;</button>
        </div>`;
    container.appendChild(row);

    // Cria os inputs customizados para a nova linha.
    // Lida com o formato de dados antigo ('date') e o novo ('start_date', 'end_date') para compatibilidade.
    const dateValue = { 
        start: exceptionData.start_date || exceptionData.date, 
        end: exceptionData.end_date || exceptionData.date 
    };
    createCustomInput('daterange', row.querySelector('[data-type="daterange"]'), null, dateValue);
    createCustomInput('time', row.querySelector('[data-time-type="start"]'), null, exceptionData.start || 'FECHADO');
    createCustomInput('time', row.querySelector('[data-time-type="end"]'), null, exceptionData.end || 'FECHADO');

    // Adiciona o evento para remover a linha.
    row.querySelector('.remove-row-button').addEventListener('click', () => row.remove());
}

/**
 * Popula a aba "Configurações" e configura seus eventos.
 * @param {object} generalSettings - Objeto com os horários gerais (schedule, exceptions).
 * @param {Function} onSave - Callback para salvar as configurações gerais.
 */
export function populateGeneralSettingsTab(generalSettings = {}, onSave) {
    const container = document.getElementById('settings-tab');
    if (!container) return;

    // Renderiza o HTML da aba apenas uma vez para evitar a perda de estado
    if (!container.innerHTML) {
        container.innerHTML = `
            <div class="bg-card p-4 sm:p-6 rounded-lg shadow-lg">
                <div class="flex flex-col sm:flex-row justify-between sm:items-center mb-4 gap-4">
                    <div>
                        <h2 class="text-2xl font-semibold">Configurações Gerais</h2>
                        <p class="text-sm text-muted mt-1">Defina o horário de funcionamento padrão do estabelecimento.</p>
                    </div>
                    <button id="save-general-settings-button" class="bg-success hover:opacity-90 text-white font-bold py-2 px-4 rounded-lg w-full sm:w-auto transition-all">Salvar Alterações</button>
                </div>
                <form id="general-settings-form" class="space-y-8">
                    <div>
                        <h3 class="text-xl font-semibold mb-3 text-primary">Horário Padrão de Funcionamento</h3>
                        <div class="space-y-2" id="general-week-schedule-body"></div>
                    </div>
                    <div>
                        <h3 class="text-xl font-semibold mb-3 text-primary">Exceções e Feriados</h3>
                        <p class="text-sm text-muted mb-3">Adicione datas específicas com horários diferentes, como feriados ou eventos.</p>
                        <div class="space-y-2" id="general-exceptions-body"></div>
                        <button type="button" id="add-general-exception-button" class="mt-4 bg-info hover:opacity-90 text-white font-bold py-2 px-4 rounded-lg transition-all">Adicionar Exceção</button>
                    </div>
                </form>
            </div>`;
    }

    const weekBody = container.querySelector('#general-week-schedule-body');
    weekBody.innerHTML = ''; // Limpa o conteúdo antes de repopular
    const weekDays = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
    const schedule = generalSettings.schedule || [];

    // Renderiza o editor de horário semanal.
    weekDays.forEach(day => {
        const daySchedule = schedule.find(d => d.day === day) || {};
        const dayId = day.toLowerCase().replace('-feira', '');
        const rowDiv = document.createElement('div');
        rowDiv.className = 'grid grid-cols-3 gap-4 items-center';
        rowDiv.innerHTML = `<div class="font-semibold">${day}</div><div id="general-start-${dayId}"></div><div id="general-end-${dayId}"></div>`;
        weekBody.appendChild(rowDiv);
        createCustomInput('time', rowDiv.querySelector(`#general-start-${dayId}`), null, daySchedule.start || 'FECHADO');
        createCustomInput('time', rowDiv.querySelector(`#general-end-${dayId}`), null, daySchedule.end || 'FECHADO');
    });

    const exceptionsBody = container.querySelector('#general-exceptions-body');
    exceptionsBody.innerHTML = ''; // Limpa o conteúdo antes de repopular
    const exceptions = generalSettings.exceptions || [];
    exceptions.forEach(ex => addGeneralExceptionRow(exceptionsBody, ex));

    // --- Event Listeners ---
    
    // Adiciona uma nova linha de exceção
    container.querySelector('#add-general-exception-button').addEventListener('click', () => {
        addGeneralExceptionRow(exceptionsBody);
    });

    // Salva todas as configurações da aba
    container.querySelector('#save-general-settings-button').addEventListener('click', (e) => {
        e.preventDefault();
        
        // Coleta os horários padrão da semana
        const updatedSchedule = Array.from(document.querySelectorAll('#general-week-schedule-body > div')).map(div => ({
            day: div.firstElementChild.textContent,
            start: JSON.parse(div.children[1].dataset.selectedValue || '""'),
            end: JSON.parse(div.children[2].dataset.selectedValue || '""')
        }));
        
        // [INÍCIO DA ALTERAÇÃO] Lógica para tratar validações silenciosas
        
        // 1. Coleta os dados de TODAS as linhas de exceção, incluindo as potencialmente inválidas.
        const allExceptions = Array.from(document.querySelectorAll('#general-exceptions-body > div')).map(div => {
            const dateRangeJSON = div.querySelector('[data-type="daterange"]').dataset.selectedValue;
            const dateRange = dateRangeJSON ? JSON.parse(dateRangeJSON) : {};

            const startTimeJSON = div.children[1].dataset.selectedValue;
            const startTime = startTimeJSON ? JSON.parse(startTimeJSON) : "";
            
            const endTimeJSON = div.children[2].dataset.selectedValue;
            const endTime = endTimeJSON ? JSON.parse(endTimeJSON) : "";

            return {
                start_date: dateRange.start || null,
                end_date: dateRange.end || null,
                start: startTime,
                end: endTime,
                desc: div.querySelector('.desc-input').value.trim()
            };
        });

        // 2. Filtra apenas as exceções que são válidas (possuem data de início e fim) para serem salvas.
        const updatedExceptions = allExceptions.filter(ex => ex.start_date && ex.end_date);

        // 3. Verifica se alguma linha foi ignorada durante a filtragem.
        const ignoredCount = allExceptions.length - updatedExceptions.length;
        if (ignoredCount > 0) {
            // Se houver linhas ignoradas, notifica o usuário de forma explícita.
            // Isso melhora a experiência do usuário, evitando que ele pense que salvou dados incompletos.
            const message = `${ignoredCount} linha(s) de exceção foram ignoradas por não terem um período de data válido.`;
            showNotification(message, 'error', 7000); // Usa o tipo 'error' para chamar atenção e aumenta a duração
        }

        // [FIM DA ALTERAÇÃO]

        // Chama a função de callback passada pelo main.js com os dados VALIDADOS.
        onSave({ schedule: updatedSchedule, exceptions: updatedExceptions }, e.currentTarget);
    });
}
