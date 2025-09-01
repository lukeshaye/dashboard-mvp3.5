/**
 * @file Renderiza o conteúdo da aba "Financeiro".
 * @version 7.7 - Melhorada a experiência do utilizador ao definir a data atual como padrão no formulário de novo lançamento.
 * - Corrigido bug de localização que causava erro de cálculo ao inserir valores com vírgula.
 * - Implementado tratamento de erro na exportação de PDF.
 * - Adicionada funcionalidade de exportação para CSV e PDF.
 */

import { formatCurrency } from '../utils/formatters.js';
import { createChart } from '../ui/charts.js';
import { createCustomInput } from '../components/customInputs.js';
import { setButtonLoadingState, restoreButtonState } from '../utils/helpers.js';
import { parseDateSafely } from '../utils/dates.js';

let financeChartInstance = null;
let viewDate = new Date();
let currentFinancials = null;
let currentOnAddExpense = null;
let currentOnDelete = null;

const SELECTORS = {
    FINANCE_TAB: '#finance-tab',
    SUMMARY_TITLE: '[data-summary="title"]',
    SUMMARY_REVENUE: '[data-summary="revenue"]',
    SUMMARY_EXPENSES: '[data-summary="expenses"]',
    SUMMARY_NET_PROFIT: '[data-summary="netProfit"]',
    FINANCE_CHART: '#financeChart',
    ENTRY_FORM: '#add-entry-form',
    ENTRY_DESC: '#entry-desc',
    ENTRY_VALUE: '#entry-value',
    ENTRY_TYPE_WRAPPER: '#entry-type-wrapper',
    ENTRY_CATEGORY_WRAPPER: '#entry-category-wrapper',
    ENTRY_DATE_WRAPPER: '#entry-date-wrapper',
    ADD_ENTRY_BTN: '#add-entry-button',
    ENTRIES_TABLE_BODY: '#entries-table-body',
    CURRENT_MONTH_DISPLAY: '#current-month-display',
    PREV_MONTH_BTN: '#prev-month-btn',
    NEXT_MONTH_BTN: '#next-month-btn',
    DELETE_BTN: '.delete-btn',
    EXPORT_PDF_BTN: '#export-pdf-btn',
    EXPORT_CSV_BTN: '#export-csv-btn',
};

// --- Funções de Exportação ---

/**
 * Coleta os dados financeiros do mês atual e prepara para exportação.
 * @returns {object} Um objeto com os dados sumarizados e a lista de lançamentos.
 */
function getMonthlyReportData() {
    const year = viewDate.getUTCFullYear();
    const month = viewDate.getUTCMonth();
    
    const entriesForMonth = currentFinancials.allEntries.filter(entry => {
        const entryDate = parseDateSafely(entry.date);
        return !isNaN(entryDate.getTime()) && entryDate.getUTCFullYear() === year && entryDate.getUTCMonth() === month;
    }).sort((a, b) => parseDateSafely(a.date) - parseDateSafely(b.date));

    const summary = calculateSummary(entriesForMonth);
    const monthName = viewDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

    return {
        monthName,
        summary,
        entries: entriesForMonth
    };
}

/**
 * Gera e baixa um arquivo CSV com o balanço financeiro do mês.
 */
function exportMonthlyReportToCSV() {
    try {
        const { monthName, summary, entries } = getMonthlyReportData();

        let csvContent = "data:text/csv;charset=utf-8,";
        
        csvContent += `Relatório Financeiro - ${monthName}\n\n`;
        csvContent += `Resumo do Mês\n`;
        csvContent += `Lucro Bruto,${formatCurrency(summary.revenue)}\n`;
        csvContent += `Despesas Totais,${formatCurrency(Math.abs(summary.expenses))}\n`;
        csvContent += `Lucro Líquido,${formatCurrency(summary.netProfit)}\n\n`;
        
        csvContent += `Detalhes dos Lançamentos\n`;
        csvContent += "Data,Descrição,Tipo,Valor\n";

        entries.forEach(entry => {
            const date = parseDateSafely(entry.date).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
            const description = `"${entry.description.replace(/"/g, '""')}"`;
            const type = entry.type;
            const value = formatCurrency(entry.value);
            csvContent += [date, description, type, value].join(",") + "\n";
        });

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        const fileName = `Relatorio_Financeiro_${monthName.replace(/ de /g, '_')}.csv`;
        link.setAttribute("download", fileName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } catch (error) {
        console.error("Falha ao gerar o relatório em CSV:", error);
        alert("Ocorreu um erro ao gerar o CSV. Por favor, tente novamente.");
    }
}

/**
 * Gera e baixa um arquivo PDF com o balanço financeiro do mês.
 * Esta função foi corrigida para ser mais robusta.
 */
function exportMonthlyReportToPDF() {
    try {
        const { monthName, summary, entries } = getMonthlyReportData();
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        // Título Principal
        doc.setFontSize(18);
        doc.text(`Relatório Financeiro - ${monthName}`, 14, 22);

        // Tabela de Resumo com título integrado
        doc.autoTable({
            startY: 30,
            head: [
                [{ content: 'Resumo do Mês', colSpan: 2, styles: { halign: 'center', fillColor: [41, 128, 185] } }]
            ],
            body: [
                ['Lucro Bruto', { content: formatCurrency(summary.revenue), styles: { halign: 'right' } }],
                ['Despesas Totais', { content: formatCurrency(Math.abs(summary.expenses)), styles: { halign: 'right' } }],
                ['Lucro Líquido', { content: formatCurrency(summary.netProfit), styles: { halign: 'right' } }],
            ],
            theme: 'grid',
            headStyles: { fontStyle: 'bold', fillColor: [31, 41, 55] },
            columnStyles: { 1: { halign: 'right' } }
        });

        const lastTable = doc.lastAutoTable || doc.autoTable.previous;
        const summaryTableFinalY = lastTable ? lastTable.finalY : 30;

        // Tabela de Lançamentos com título integrado
        const tableBody = entries.map(entry => [
            parseDateSafely(entry.date).toLocaleDateString('pt-BR', { timeZone: 'UTC' }),
            entry.description,
            entry.type,
            { content: formatCurrency(entry.value), styles: { halign: 'right' } }
        ]);

        doc.autoTable({
            startY: summaryTableFinalY + 15, // Adiciona uma margem de 15 unidades
            head: [
                [{ content: 'Detalhes dos Lançamentos', colSpan: 4, styles: { halign: 'center', fillColor: [41, 128, 185] } }],
                ['Data', 'Descrição', 'Tipo', 'Valor']
            ],
            body: tableBody,
            theme: 'striped',
            headStyles: { fontStyle: 'bold', fillColor: [31, 41, 55] },
            styles: { fontSize: 9 },
            columnStyles: { 3: { halign: 'right' } }
        });

        const fileName = `Relatorio_Financeiro_${monthName.replace(/ de /g, '_')}.pdf`;
        doc.save(fileName);

    } catch (error) {
        console.error("Falha ao gerar o relatório em PDF:", error);
        throw new Error("Não foi possível gerar o PDF. Verifique o console para mais detalhes.");
    }
}


function calculateSummary(entries) {
    const summary = entries.reduce((acc, entry) => {
        const value = Number(entry.value) || 0;
        if (value > 0) {
            acc.revenue += value;
        } else {
            acc.expenses += value;
        }
        return acc;
    }, { revenue: 0, expenses: 0 });
    summary.netProfit = summary.revenue + summary.expenses;
    return summary;
}

function createDeleteIcon() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'h-5 w-5 pointer-events-none');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('fill', 'currentColor');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill-rule', 'evenodd');
    path.setAttribute('d', 'M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z');
    path.setAttribute('clip-rule', 'evenodd');
    svg.appendChild(path);
    return svg;
}

function renderEntriesTable(entries, tableBody, tableName) {
    tableBody.innerHTML = '';
    if (entries.length === 0) {
        const row = tableBody.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 5;
        cell.className = 'text-center py-4 text-muted';
        cell.textContent = 'Nenhum lançamento registrado para este mês.';
        return;
    }

    const fragment = document.createDocumentFragment();
    entries
        .sort((a, b) => parseDateSafely(b.date) - parseDateSafely(a.date))
        .forEach(entry => {
            const row = document.createElement('tr');
            row.className = 'border-b border-main';
            const formattedDate = parseDateSafely(entry.date).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
            const typeClass = entry.type === 'Fixa' ? 'bg-blue-500/20 text-blue-300' : (entry.type === 'Receita' ? 'bg-green-500/20 text-green-300' : 'bg-purple-500/20 text-purple-300');
            const dateCell = row.insertCell();
            dateCell.className = 'py-3 px-4';
            dateCell.textContent = formattedDate;
            const descCell = row.insertCell();
            descCell.className = 'py-3 px-4';
            descCell.textContent = entry.description;
            const valueCell = row.insertCell();
            valueCell.className = `py-3 px-4 ${entry.value < 0 ? 'text-red-400' : 'text-green-400'}`;
            valueCell.textContent = formatCurrency(entry.value);
            const typeCell = row.insertCell();
            typeCell.className = 'py-3 px-4';
            const typeSpan = document.createElement('span');
            typeSpan.className = `px-2 py-1 text-xs font-medium rounded-full ${typeClass}`;
            typeSpan.textContent = entry.type;
            typeCell.appendChild(typeSpan);
            const actionCell = row.insertCell();
            actionCell.className = 'py-3 px-4 text-right';
            if (!entry.isVirtual) {
                const button = document.createElement('button');
                button.className = 'delete-btn text-muted hover:text-red-500 transition-colors disabled:opacity-50';
                button.title = 'Excluir Lançamento';
                button.dataset.id = entry.id;
                button.dataset.tableName = tableName;
                button.appendChild(createDeleteIcon());
                actionCell.appendChild(button);
            }
            fragment.appendChild(row);
        });
    tableBody.appendChild(fragment);
}

function updateDisplayedMonthData(tableName) {
    if (!currentFinancials || !currentFinancials.allEntries) return;
    const year = viewDate.getUTCFullYear();
    const month = viewDate.getUTCMonth();
    const container = document.querySelector(SELECTORS.FINANCE_TAB);
    if (!container) return;
    const entriesForMonth = currentFinancials.allEntries.filter(entry => {
        const entryDate = parseDateSafely(entry.date);
        return !isNaN(entryDate.getTime()) && entryDate.getUTCFullYear() === year && entryDate.getUTCMonth() === month;
    });
    const summaryData = calculateSummary(entriesForMonth);
    container.querySelector(SELECTORS.SUMMARY_REVENUE).textContent = formatCurrency(summaryData.revenue);
    container.querySelector(SELECTORS.SUMMARY_EXPENSES).textContent = formatCurrency(Math.abs(summaryData.expenses));
    const netProfitEl = container.querySelector(SELECTORS.SUMMARY_NET_PROFIT);
    netProfitEl.textContent = formatCurrency(summaryData.netProfit);
    netProfitEl.className = `text-2xl font-bold ${summaryData.netProfit >= 0 ? 'text-primary' : 'text-red-400'}`;
    const now = new Date();
    const isCurrentMonth = now.getFullYear() === year && now.getMonth() === month;
    const title = isCurrentMonth ? 'Resumo Financeiro (Mês Atual)' : `Resumo Financeiro (${viewDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })})`;
    container.querySelector(SELECTORS.SUMMARY_TITLE).textContent = title;
    container.querySelector(SELECTORS.CURRENT_MONTH_DISPLAY).textContent = viewDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const tableBody = container.querySelector(SELECTORS.ENTRIES_TABLE_BODY);
    renderEntriesTable(entriesForMonth, tableBody, tableName);
}

function showFormError(field, message) {
    clearFormError(field);
    const error = document.createElement('p');
    error.className = 'form-error-message text-red-500 text-xs mt-1';
    error.textContent = message;
    field.parentNode.appendChild(error);
    field.classList.add('border-red-500');
}

function clearFormError(field) {
    const parent = field.parentNode;
    const oldError = parent.querySelector('.form-error-message');
    if (oldError) parent.removeChild(oldError);
    field.classList.remove('border-red-500');
}

function resetFormAndCustomInputs(container) {
    const descInput = container.querySelector(SELECTORS.ENTRY_DESC);
    const valueInput = container.querySelector(SELECTORS.ENTRY_VALUE);
    if (descInput) descInput.value = '';
    if (valueInput) valueInput.value = '';

    const typeWrapper = container.querySelector(SELECTORS.ENTRY_TYPE_WRAPPER);
    if (typeWrapper) createCustomInput('select', typeWrapper, [{ value: 'Despesa', label: 'Despesa' }, { value: 'Receita', label: 'Receita' }], 'Despesa');
    
    const categoryWrapper = container.querySelector(SELECTORS.ENTRY_CATEGORY_WRAPPER);
    if (categoryWrapper) createCustomInput('select', categoryWrapper, [{ value: 'Pontual', label: 'Pontual' }, { value: 'Fixa', label: 'Fixa' }], 'Pontual');
    
    // [INÍCIO DA MELHORIA]
    const dateWrapper = container.querySelector(SELECTORS.ENTRY_DATE_WRAPPER);
    if (dateWrapper) {
        // Define a data atual como padrão, em vez do primeiro dia do mês visualizado.
        const today = new Date();
        const year = today.getFullYear();
        const month = (today.getMonth() + 1).toString().padStart(2, '0');
        const day = today.getDate().toString().padStart(2, '0');
        const todayString = `${year}-${month}-${day}`;
        createCustomInput('date', dateWrapper, null, todayString);
    }
    // [FIM DA MELHORIA]
}

export function populateFinanceTab(financials, onAddEntry, onDelete, tableName = 'financial_entries') {
    if (!financials) return;
    const container = document.querySelector(SELECTORS.FINANCE_TAB);
    if (!container) return;
    currentFinancials = financials;
    currentOnAddExpense = onAddEntry;
    currentOnDelete = onDelete;
    viewDate = new Date();
    if (!container.innerHTML.trim()) {
        container.innerHTML = `
            <div class="space-y-8">
                <div>
                    <h2 class="text-2xl font-semibold mb-4" data-summary="title"></h2>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-6">
                        <div class="bg-card rounded-lg p-6 border border-main"><p class="text-muted text-sm">Lucro Bruto</p><p class="text-2xl font-bold text-green-400" data-summary="revenue"></p></div>
                        <div class="bg-card rounded-lg p-6 border border-main"><p class="text-muted text-sm">Despesas Totais</p><p class="text-2xl font-bold text-red-400" data-summary="expenses"></p></div>
                        <div class="bg-card rounded-lg p-6 border border-main"><p class="text-muted text-sm">Lucro Líquido</p><p class="text-2xl font-bold" data-summary="netProfit"></p></div>
                    </div>
                </div>
                <div class="bg-card rounded-lg p-6 border border-main">
                    <h2 class="text-xl font-semibold mb-4 text-primary">Balanço Anual</h2>
                    <div class="h-80"><canvas id="financeChart"></canvas></div>
                </div>
                <div class="grid grid-cols-1 lg:grid-cols-5 gap-8">
                    <div class="lg:col-span-2 bg-card p-6 rounded-lg border border-main">
                        <h2 class="text-xl font-semibold mb-4">Adicionar Lançamento</h2>
                        <form id="add-entry-form" class="space-y-4" novalidate>
                            <div><label class="text-sm">Tipo de Lançamento</label><div id="entry-type-wrapper" class="mt-1"></div></div>
                            <div><label for="entry-desc" class="text-sm">Descrição</label><input type="text" id="entry-desc" class="mt-1 bg-interactive border border-main rounded-md p-2 w-full text-white" required></div>
                            <div><label for="entry-value" class="text-sm">Valor (R$)</label><input type="text" id="entry-value" class="mt-1 bg-interactive border border-main rounded-md p-2 w-full text-white" required placeholder="Ex: 25,50"></div>
                            <div><label class="text-sm">Categoria</label><div id="entry-category-wrapper" class="mt-1"></div></div>
                            <div><label class="text-sm">Data</label><div id="entry-date-wrapper" class="mt-1"></div></div>
                            <button type="submit" id="add-entry-button" class="w-full bg-info hover:opacity-90 text-white font-bold py-2 px-4 rounded-lg transition-all">Adicionar Lançamento</button>
                        </form>
                    </div>
                    <div class="lg:col-span-3 bg-card p-6 rounded-lg border border-main">
                        <div class="flex flex-col sm:flex-row justify-between sm:items-center mb-4 gap-4 flex-wrap">
                            <h2 class="text-xl font-semibold">Detalhes dos Lançamentos</h2>
                            <div class="flex items-center gap-2">
                                <button id="prev-month-btn" class="p-2 rounded-md bg-interactive hover:bg-interactive-hover transition-colors" title="Mês Anterior">&lt;</button>
                                <span id="current-month-display" class="font-semibold text-primary text-center w-32"></span>
                                <button id="next-month-btn" class="p-2 rounded-md bg-interactive hover:bg-interactive-hover transition-colors" title="Próximo Mês">&gt;</button>
                            </div>
                            <div class="flex items-center gap-2">
                                <button id="export-csv-btn" class="flex items-center gap-1.5 text-sm bg-green-500/20 hover:bg-green-500/40 text-green-300 font-semibold py-1.5 px-3 rounded-md transition-all" title="Exportar para CSV">
                                    <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                                    CSV
                                </button>
                                <button id="export-pdf-btn" class="flex items-center gap-1.5 text-sm bg-red-500/20 hover:bg-red-500/40 text-red-400 font-semibold py-1.5 px-3 rounded-md transition-all" title="Exportar para PDF">
                                    <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                                    PDF
                                </button>
                            </div>
                        </div>
                        <div class="overflow-x-auto max-h-96 scrollable-list">
                            <table class="w-full text-left">
                                <thead class="sticky top-0 bg-card">
                                    <tr class="border-b border-main"><th class="py-2 px-4 font-semibold">Data</th><th class="py-2 px-4 font-semibold">Descrição</th><th class="py-2 px-4 font-semibold">Valor</th><th class="py-2 px-4 font-semibold">Tipo</th><th></th></tr>
                                </thead>
                                <tbody id="entries-table-body"></tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        `;

        resetFormAndCustomInputs(container);
        const entryForm = container.querySelector(SELECTORS.ENTRY_FORM);
        const descInput = container.querySelector(SELECTORS.ENTRY_DESC);
        const valueInput = container.querySelector(SELECTORS.ENTRY_VALUE);
        const dateWrapper = container.querySelector(SELECTORS.ENTRY_DATE_WRAPPER);
        const submitButton = container.querySelector(SELECTORS.ADD_ENTRY_BTN);
        descInput.addEventListener('input', () => clearFormError(descInput));
        valueInput.addEventListener('input', () => clearFormError(valueInput));
        new MutationObserver(() => clearFormError(dateWrapper)).observe(dateWrapper, { attributes: true, attributeFilter: ['data-selected-value'] });
        
        entryForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const description = descInput.value.trim();
            
            const valueString = valueInput.value.replace(',', '.');
            const value = parseFloat(valueString);

            const dateValue = JSON.parse(dateWrapper.dataset.selectedValue || 'null');
            const entryType = JSON.parse(container.querySelector(SELECTORS.ENTRY_TYPE_WRAPPER).dataset.selectedValue);
            
            let hasError = false;
            if (!description) { showFormError(descInput, "A descrição não pode estar vazia."); hasError = true; }
            if (isNaN(value) || value <= 0) { showFormError(valueInput, "O valor deve ser um número maior que zero."); hasError = true; }
            if (!dateValue || isNaN(parseDateSafely(dateValue).getTime())) { showFormError(dateWrapper, "A data selecionada é inválida."); hasError = true; }
            if (hasError) return;
            
            const valueInCents = Math.round(value * 100);
            const finalValue = entryType === 'Despesa' ? -Math.abs(valueInCents) : Math.abs(valueInCents);

            const entryData = {
                description,
                value: finalValue,
                type: JSON.parse(container.querySelector(SELECTORS.ENTRY_CATEGORY_WRAPPER).dataset.selectedValue),
                entry_date: dateValue,
            };
            try {
                setButtonLoadingState(submitButton, 'Adicionando...');
                if (currentOnAddExpense) await currentOnAddExpense(entryData);
                restoreButtonState(submitButton, true, 'Adicionado!');
                resetFormAndCustomInputs(container);
                descInput.focus();
            } catch (error) {
                console.error("Erro ao adicionar lançamento:", error);
                restoreButtonState(submitButton, false, 'Erro ao Adicionar!');
            }
        });
        
        const changeMonth = (offset) => {
            viewDate.setUTCDate(1);
            viewDate.setUTCMonth(viewDate.getUTCMonth() + offset);
            updateDisplayedMonthData(tableName);
        };
        
        container.querySelector(SELECTORS.PREV_MONTH_BTN).addEventListener('click', () => changeMonth(-1));
        container.querySelector(SELECTORS.NEXT_MONTH_BTN).addEventListener('click', () => changeMonth(1));
        
        container.querySelector(SELECTORS.EXPORT_CSV_BTN).addEventListener('click', exportMonthlyReportToCSV);
        
        container.querySelector(SELECTORS.EXPORT_PDF_BTN).addEventListener('click', () => {
            try {
                exportMonthlyReportToPDF();
            } catch (error) {
                console.error(error);
                alert("Ocorreu um erro ao gerar o PDF. Por favor, tente novamente.");
            }
        });
        
        container.querySelector(SELECTORS.ENTRIES_TABLE_BODY).addEventListener('click', (e) => {
            const deleteButton = e.target.closest(SELECTORS.DELETE_BTN);
            if (deleteButton && currentOnDelete) {
                currentOnDelete(deleteButton.dataset.id, deleteButton.dataset.tableName);
            }
        });
    }
    
    if (financeChartInstance) financeChartInstance.destroy();
    if (financials.annualSummary) {
        financeChartInstance = createChart('financeChart', 'bar', financials.annualSummary,
            { y: { beginAtZero: true, ticks: { color: 'var(--color-text-muted)' }, grid: { color: 'var(--color-border-main)' } }, x: { ticks: { color: 'var(--color-text-muted)' }, grid: { display: false } } },
            [
                { label: 'Faturamento', data: financials.annualSummary.revenueData, backgroundColor: 'var(--chart-color-4)' },
                { label: 'Despesas', data: financials.annualSummary.expenseData, backgroundColor: 'var(--chart-color-3)' }
            ]
        );
    }
    updateDisplayedMonthData(tableName);
}
