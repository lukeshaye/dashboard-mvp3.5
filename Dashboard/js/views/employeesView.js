/**
 * @file Renderiza o conteúdo da aba "Funcionários".
 * @version 2.1 - Aprimorada a lógica de salvamento de exceções para notificar o usuário
 * sobre linhas inválidas que são ignoradas, eliminando a "validação silenciosa".
 * - Adicionada a importação do módulo de notificações.
 */

import { createCustomInput } from '../components/customInputs.js';
// [INÍCIO DA ALTERAÇÃO] Importa a função de notificação para fornecer feedback explícito.
import { showNotification } from '../ui/notifications.js';
// [FIM DA ALTERAÇÃO]

// --- Funções Auxiliares de Renderização ---

/**
 * Adiciona uma linha de profissional na lista da UI.
 * @param {HTMLElement} container - O elemento container da lista de profissionais.
 * @param {string} name - O nome do profissional a ser adicionado.
 */
function addEmployeeRow(container, name) {
    const div = document.createElement('div');
    div.className = 'flex items-center gap-2 bg-interactive p-2 rounded';
    
    // Cria os elementos de forma segura para evitar injeção de HTML
    const nameSpan = document.createElement('span');
    nameSpan.className = 'employee-name flex-grow';
    nameSpan.textContent = name;

    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'remove-row-button text-red-500 hover:text-red-400 font-bold p-1 rounded-full flex items-center justify-center w-6 h-6 transition-all';
    removeButton.innerHTML = '&times;'; // 'X' para remover
    removeButton.title = 'Remover Profissional';
    
    div.appendChild(nameSpan);
    div.appendChild(removeButton);
    container.appendChild(div);

    removeButton.addEventListener('click', () => div.remove());
}

/**
 * Adiciona uma linha de exceção de horário na UI.
 * @param {HTMLElement} tbody - O corpo da tabela de exceções.
 * @param {object} [exceptionData={}] - O objeto de exceção com start_date, end_date, start, end, desc.
 */
function addEmployeeExceptionRow(tbody, exceptionData = {}) {
    const row = document.createElement('div');
    row.className = 'grid grid-cols-1 sm:grid-cols-5 gap-2 items-center';
    row.innerHTML = `
        <div class="sm:col-span-2" data-type="daterange"></div>
        <div data-type="time" data-time-type="start"></div>
        <div data-type="time" data-time-type="end"></div>
        <div class="flex items-center gap-2">
            <input type="text" value="${exceptionData.desc || ''}" placeholder="Ex: Férias" class="desc-input bg-interactive border border-main rounded-md p-2 w-full text-white">
            <button type="button" class="remove-row-button text-red-500 hover:text-red-400 p-1 rounded-full flex items-center justify-center w-8 h-8 transition-all" title="Remover Exceção">&times;</button>
        </div>`;
    tbody.appendChild(row);

    // Usa o tipo 'daterange' para o seletor de período
    const dateValue = { start: exceptionData.start_date, end: exceptionData.end_date };
    createCustomInput('daterange', row.querySelector('[data-type="daterange"]'), null, dateValue);
    
    createCustomInput('time', row.querySelector('[data-time-type="start"]'), null, exceptionData.start || 'FECHADO');
    createCustomInput('time', row.querySelector('[data-time-type="end"]'), null, exceptionData.end || 'FECHADO');

    row.querySelector('.remove-row-button').addEventListener('click', () => row.remove());
}

/**
 * Exibe os horários de um profissional selecionado.
 * @param {string} professionalName - O nome do profissional.
 * @param {object} professionalSchedules - O objeto contendo os horários de todos os profissionais.
 */
function displayEmployeeSchedule(professionalName, professionalSchedules) {
    const managerDiv = document.getElementById('employee-schedule-manager');
    const saveButton = document.getElementById('save-employee-schedule-button');

    // Esconde o editor se nenhum profissional for selecionado
    if (!professionalName) {
        managerDiv.classList.add('hidden');
        saveButton.disabled = true;
        return;
    }

    managerDiv.classList.remove('hidden');
    saveButton.disabled = false;
    
    const schedule = professionalSchedules[professionalName] || { standard: [], exceptions: [] };
    const weekDays = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
    
    const weekBody = document.getElementById('employee-week-schedule-body');
    const lunchBody = document.getElementById('employee-lunch-schedule-body');
    weekBody.innerHTML = '';
    lunchBody.innerHTML = '';

    // Renderiza os horários padrão e de almoço
    weekDays.forEach(day => {
        const daySchedule = schedule.standard.find(d => d.day === day) || {};
        const dayId = day.toLowerCase().replace('-feira', '');
        
        const workRow = document.createElement('div');
        workRow.className = 'grid grid-cols-3 gap-4 items-center';
        workRow.innerHTML = `<div class="font-semibold">${day}</div><div id="emp-start-${dayId}"></div><div id="emp-end-${dayId}"></div>`;
        weekBody.appendChild(workRow);
        createCustomInput('time', workRow.querySelector(`#emp-start-${dayId}`), null, daySchedule.start || 'FECHADO');
        createCustomInput('time', workRow.querySelector(`#emp-end-${dayId}`), null, daySchedule.end || 'FECHADO');
        
        const lunchRow = document.createElement('div');
        lunchRow.className = 'grid grid-cols-3 gap-4 items-center';
        lunchRow.innerHTML = `<div class="font-semibold">${day}</div><div id="emp-lunch-start-${dayId}"></div><div id="emp-lunch-end-${dayId}"></div>`;
        lunchBody.appendChild(lunchRow);
        createCustomInput('time', lunchRow.querySelector(`#emp-lunch-start-${dayId}`), null, daySchedule.lunchStart || 'FECHADO');
        createCustomInput('time', lunchRow.querySelector(`#emp-lunch-end-${dayId}`), null, daySchedule.lunchEnd || 'FECHADO');
    });

    // Renderiza a lista de exceções
    const exceptionsBody = document.getElementById('employee-exceptions-body');
    exceptionsBody.innerHTML = '';
    (schedule.exceptions || []).forEach(ex => addEmployeeExceptionRow(exceptionsBody, ex));
}

// --- Função Principal Exportada ---

/**
 * Popula a aba "Funcionários" e configura seus eventos.
 * @param {Array<string>} professionals - A lista de nomes dos profissionais.
 * @param {object} professionalSchedules - O objeto com os horários dos profissionais.
 * @param {Function} onSaveList - Callback para salvar a lista de profissionais.
 * @param {Function} onSaveSchedule - Callback para salvar os horários de um profissional.
 */
export function populateEmployeesTab(professionals = [], professionalSchedules = {}, onSaveList, onSaveSchedule) {
    const container = document.getElementById('employees-tab');
    if (!container) return;

    // Renderiza o HTML da aba apenas uma vez para evitar a perda de estado
    if (!container.innerHTML) {
        container.innerHTML = `
            <div class="bg-card p-4 sm:p-6 rounded-lg shadow-lg">
                <div class="grid grid-cols-1 lg:grid-cols-3 gap-x-12 gap-y-8">
                    <!-- Coluna da Lista de Profissionais -->
                    <div class="lg:col-span-1">
                        <h2 class="text-2xl font-semibold mb-2">Profissionais</h2>
                        <p class="text-sm text-muted mb-4">Adicione e remova os profissionais da sua equipe.</p>
                        <div id="employees-list" class="space-y-2 mb-4 scrollable-list max-h-96"></div>
                        <div class="flex flex-col sm:flex-row gap-2 mb-4">
                            <input type="text" id="new-employee-name" placeholder="Nome do profissional" class="bg-interactive border border-main rounded-md p-2 w-full text-white">
                            <button type="button" id="add-employee-button" class="bg-info hover:opacity-90 text-white font-bold py-2 px-4 rounded-lg transition-all">Adicionar</button>
                        </div>
                        <button id="save-employees-button" class="bg-success hover:opacity-90 text-white font-bold py-2 px-4 rounded-lg w-full transition-all">Salvar Lista de Profissionais</button>
                    </div>
                    <!-- Coluna do Editor de Horários -->
                    <div class="lg:col-span-2">
                        <div class="flex flex-col sm:flex-row justify-between sm:items-center mb-4 gap-4">
                            <div>
                                <h2 class="text-2xl font-semibold">Horários do Profissional</h2>
                                <p class="text-sm text-muted">Selecione um profissional para editar seus horários.</p>
                            </div>
                            <button id="save-employee-schedule-button" class="bg-success hover:opacity-90 text-white font-bold py-2 px-4 rounded-lg w-full sm:w-auto transition-all" disabled>Salvar Horários</button>
                        </div>
                        <div class="mb-4"><div id="employee-selector-wrapper"></div></div>
                        <div id="employee-schedule-manager" class="hidden space-y-8">
                            <div>
                                <h3 class="text-xl font-semibold mb-3 text-primary">Horário Padrão</h3>
                                <div class="space-y-2" id="employee-week-schedule-body"></div>
                            </div>
                            <div class="mt-8">
                                <h3 class="text-xl font-semibold mb-3 text-primary">Horário de Almoço</h3>
                                <div class="space-y-2" id="employee-lunch-schedule-body"></div>
                            </div>
                            <div>
                                <h3 class="text-xl font-semibold mb-3 text-primary">Exceções e Férias</h3>
                                <div class="space-y-2" id="employee-exceptions-body"></div>
                                <button type="button" id="add-employee-exception-button" class="mt-4 bg-info hover:opacity-90 text-white font-bold py-2 px-4 rounded-lg transition-all">Adicionar Exceção</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>`;
    }
    
    // Popula a lista de profissionais
    const employeesListContainer = container.querySelector('#employees-list');
    employeesListContainer.innerHTML = ''; // Limpa a lista antes de repopular
    professionals.forEach(name => addEmployeeRow(employeesListContainer, name));

    // Cria o seletor de profissionais
    const employeeOptions = [{ value: '', label: '-- Selecione --', disabled: true }, ...professionals.map(name => ({ value: name, label: name }))];
    createCustomInput('select', container.querySelector('#employee-selector-wrapper'), employeeOptions, '', (selectedValue) => {
        displayEmployeeSchedule(selectedValue, professionalSchedules);
    });

    // --- Event Listeners ---

    // Botão para adicionar um novo profissional
    container.querySelector('#add-employee-button').addEventListener('click', () => {
        const input = document.getElementById('new-employee-name');
        const newName = input.value.trim();
        if (newName) {
            addEmployeeRow(employeesListContainer, newName);
            input.value = '';
        } else {
            // Adiciona um feedback visual se o nome estiver vazio
            input.classList.add('border-red-500');
            setTimeout(() => input.classList.remove('border-red-500'), 2000);
        }
    });

    // Botão para adicionar uma nova linha de exceção
    container.querySelector('#add-employee-exception-button').addEventListener('click', () => {
        addEmployeeExceptionRow(document.getElementById('employee-exceptions-body'));
    });

    // Botão para salvar a lista de profissionais
    container.querySelector('#save-employees-button').addEventListener('click', (e) => {
        const updatedProfessionals = Array.from(document.querySelectorAll('#employees-list .employee-name')).map(span => span.textContent);
        onSaveList(updatedProfessionals, e.currentTarget);
    });

    // Botão para salvar os horários do profissional selecionado
    container.querySelector('#save-employee-schedule-button').addEventListener('click', (e) => {
        const professionalName = JSON.parse(document.getElementById('employee-selector-wrapper').dataset.selectedValue || '""');
        if (!professionalName) return;
        
        // Coleta os horários padrão
        const standard = Array.from(document.querySelectorAll('#employee-week-schedule-body > div')).map(div => ({
            day: div.firstElementChild.textContent,
            start: JSON.parse(div.children[1].dataset.selectedValue || '""'),
            end: JSON.parse(div.children[2].dataset.selectedValue || '""'),
        }));
        
        // Coleta os horários de almoço
        const lunch = Array.from(document.querySelectorAll('#employee-lunch-schedule-body > div')).map(div => ({
            day: div.firstElementChild.textContent,
            lunchStart: JSON.parse(div.children[1].dataset.selectedValue || '""'),
            lunchEnd: JSON.parse(div.children[2].dataset.selectedValue || '""'),
        }));

        // Combina os horários padrão e de almoço
        const combinedStandard = standard.map(s => ({ ...s, ...lunch.find(l => l.day === s.day) }));
        
        // [INÍCIO DA ALTERAÇÃO] Lógica para tratar validações silenciosas

        // 1. Coleta os dados de TODAS as linhas de exceção, incluindo as potencialmente inválidas.
        const allExceptions = Array.from(document.querySelectorAll('#employee-exceptions-body > div')).map(div => {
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
        const exceptions = allExceptions.filter(ex => ex.start_date && ex.end_date);

        // 3. Verifica se alguma linha foi ignorada durante a filtragem e notifica o usuário.
        const ignoredCount = allExceptions.length - exceptions.length;
        if (ignoredCount > 0) {
            const message = `${ignoredCount} linha(s) de exceção foram ignoradas por não terem um período de data válido.`;
            showNotification(message, 'error', 7000);
        }

        // [FIM DA ALTERAÇÃO]

        onSaveSchedule(professionalName, { standard: combinedStandard, exceptions }, e.currentTarget);
    });
}
