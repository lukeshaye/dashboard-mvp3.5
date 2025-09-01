/**
 * @file Ponto de entrada principal e orquestrador da aplicação do dashboard.
 * @version 7.3 - Corrigida a lógica de manipulação de preços no modal de edição de agendamento
 * para garantir que valores com vírgula sejam sempre processados corretamente.
 * - Corrigido bug de fuso horário (cálculos de data agora são feitos em UTC).
 * - Integrado sistema de notificações (toast) para feedback do utilizador.
 */

// --- 1. IMPORTAÇÕES DE MÓDulos ---

// API e Gestão de Estado
import * as api from './api/supabaseService.js';
import { getDashboardData, setDashboardData } from './utils/state.js';

// Componentes da UI
import { setupMobileNav } from './ui/mobileNav.js';
import { switchTab } from './ui/tabs.js';
import { openEditModal, closeEditModal, openDeleteModal, closeDeleteModal, showModalError } from './ui/modals.js';
import { setButtonLoadingState, restoreButtonState } from './utils/helpers.js';
import { showNotification } from './ui/notifications.js';

// Visualizações (Views)
import { populateAnalyticsTab } from './views/overviewView.js';
import { populateSchedulesTab } from './views/schedulesView.js';
import { populateFinanceTab } from './views/financeView.js';
import { populateProductsTab } from './views/productsView.js';
import { populateEmployeesTab } from './views/employeesView.js';
import { populateGeneralSettingsTab } from './views/settingsView.js';

// Utilitários
import { parseDateSafely } from './utils/dates.js';

// --- 2. LÓGICA DE PROCESSAMENTO DE DADOS (Data Processing) ---

/**
 * Expande as despesas fixas, gerando uma entrada virtual para cada mês.
 * @param {Array} financialData - A lista de todas as entradas financeiras.
 * @param {Date} today - O objeto Date representando o dia de hoje (em UTC).
 * @returns {Array} Uma lista de entradas de despesas fixas virtuais.
 */
function expandFixedEntries(financialData, today) {
    const fixedEntries = [];
    const fixedExpenses = financialData.filter(e => e.type === 'Fixa' && Number(e.value) < 0);

    fixedExpenses.forEach(entry => {
        const startDate = parseDateSafely(entry.entry_date);
        if (isNaN(startDate.getTime())) return;

        const startDay = startDate.getUTCDate();
        let monthRunner = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), 1));

        while (monthRunner <= today) {
            const currentYear = monthRunner.getUTCFullYear();
            const currentMonth = monthRunner.getUTCMonth();
            const lastDayOfMonth = new Date(Date.UTC(currentYear, currentMonth + 1, 0)).getUTCDate();
            const dayForThisMonth = Math.min(startDay, lastDayOfMonth);
            const dateForThisEntry = new Date(Date.UTC(currentYear, currentMonth, dayForThisMonth));

            fixedEntries.push({
                ...entry,
                id: `${entry.id}-${dateForThisEntry.toISOString().slice(0, 7)}`,
                date: dateForThisEntry.toISOString().split('T')[0],
                originalId: entry.id,
                isVirtual: true,
            });

            monthRunner.setUTCMonth(monthRunner.getUTCMonth() + 1);
        }
    });
    return fixedEntries;
}

/**
 * Processa os dados brutos da API para gerar as análises e os dados financeiros consolidados.
 * @param {Array} appointmentsData - Dados brutos de agendamentos.
 * @param {Array} financialData - Dados brutos de lançamentos financeiros.
 * @returns {object} Um objeto contendo as análises e os dados financeiros processados.
 */
function calculateAnalytics(appointmentsData, financialData) {
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const todayStr = today.toISOString().split('T')[0];
    const currentYear = today.getUTCFullYear();

    // KPIs (Key Performance Indicators)
    const todayAppointments = appointmentsData.filter(row => row.appointment_datetime.startsWith(todayStr));
    const ganhosDia = todayAppointments.reduce((sum, row) => sum + (Number(row.price) || 0), 0);
    const agendamentosHoje = todayAppointments.length;
    const ticketMedio = agendamentosHoje > 0 ? ganhosDia / agendamentosHoje : 0;

    // Agenda do Dia
    const agendaDoDia = todayAppointments.map(row => ({
        hora: new Date(row.appointment_datetime).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }),
        cliente: row.client_name,
        servico: row.service,
        preco: Number(row.price) || 0,
        professional: row.professional_name || '',
        telefone: row.phone
    })).sort((a, b) => a.hora.localeCompare(b.hora));

    // Desempenho Semanal
    const weeklyGains = { labels: [], data: [] };
    for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setUTCDate(today.getUTCDate() - i);
        const dateStr = date.toISOString().split('T')[0];
        const dayLabel = date.toLocaleDateString('pt-BR', { weekday: 'short' });
        const dayGain = appointmentsData.filter(row => row.appointment_datetime.startsWith(dateStr)).reduce((sum, row) => sum + (Number(row.price) || 0), 0);
        weeklyGains.labels.push(`${dayLabel} (${date.toLocaleDateString('pt-BR', {day: '2-digit', month:'2-digit'})})`);
        weeklyGains.data.push(dayGain / 100); // Converte para reais para o gráfico
    }

    // Popularidade (Serviços e Profissionais)
    const serviceCounts = appointmentsData.reduce((acc, row) => { if (row.service) { acc[row.service] = (acc[row.service] || 0) + 1; } return acc; }, {});
    const popularServices = { labels: Object.keys(serviceCounts), data: Object.values(serviceCounts) };
    const professionalCounts = appointmentsData.reduce((acc, row) => { if (row.professional_name) { acc[row.professional_name] = (acc[row.professional_name] || 0) + 1; } return acc; }, {});
    const popularProfessionals = { labels: Object.keys(professionalCounts), data: Object.values(professionalCounts) };

    // Consolidação Financeira
    let allEntries = [];
    appointmentsData.forEach(app => {
        allEntries.push({
            id: `app-${app.id}`,
            date: app.appointment_datetime.split('T')[0],
            description: `Serviço: ${app.service} (${app.client_name})`,
            value: Number(app.price) || 0,
            type: 'Receita',
            isVirtual: true
        });
    });
    financialData.filter(e => e.type !== 'Fixa').forEach(entry => {
        allEntries.push({ ...entry, date: entry.entry_date, isVirtual: false });
    });
    allEntries = allEntries.concat(expandFixedEntries(financialData, today));

    const annualSummary = {
        labels: ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"],
        revenueData: Array(12).fill(0),
        expenseData: Array(12).fill(0)
    };
    allEntries.forEach(entry => {
        const entryDate = parseDateSafely(entry.date);
        if (isNaN(entryDate.getTime()) || entryDate.getUTCFullYear() !== currentYear) return;
        const month = entryDate.getUTCMonth();
        const value = Number(entry.value) || 0;
        if (value > 0) {
            annualSummary.revenueData[month] += value / 100; // Converte para reais
        } else {
            annualSummary.expenseData[month] += Math.abs(value) / 100; // Converte para reais
        }
    });

    return {
        analytics: {
            kpis: { ganhosDia, agendamentosHoje, ticketMedio },
            agendaDoDia,
            desempenhoSemanal: weeklyGains,
            popularidadeServicos: popularServices,
            popularidadeProfissionais: popularProfessionals,
        },
        financials: {
            annualSummary,
            allEntries: allEntries.map(e => ({...e, id: e.originalId || e.id }))
        }
    };
}

// --- 3. FUNÇÃO PRINCIPAL DE RENDERIZAÇÃO E ATUALIZAÇÃO ---

/**
 * Busca todos os dados, processa-os e atualiza a UI completa.
 */
async function refreshUI() {
    const lastUpdatedEl = document.getElementById('last-updated');
    if (lastUpdatedEl) lastUpdatedEl.textContent = 'A atualizar...';

    try {
        const { data: apiData, error } = await api.fetchAllDashboardData();
        if (error) throw error;

        const { settings, appointments, financialEntries, products } = apiData;
        
        const { analytics, financials } = calculateAnalytics(appointments, financialEntries);
        
        const now = new Date();
        const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
        
        const futureAppointments = appointments
            .filter(app => parseDateSafely(app.appointment_datetime.split('T')[0]) >= today)
            .sort((a, b) => new Date(a.appointment_datetime) - new Date(b.appointment_datetime))
            .map(app => {
                const dateObj = new Date(app.appointment_datetime);
                return {
                    id: app.id,
                    nome: app.client_name,
                    telefone: app.phone,
                    data: dateObj.toISOString().split('T')[0],
                    hora: dateObj.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }),
                    servico: app.service,
                    preco: app.price,
                    professional: app.professional_name,
                };
            });

        setDashboardData({
            settings: {
                id: settings.id,
                professionals: settings.professionals || [],
                professionalSchedules: settings.professional_schedules || {},
                general: settings.general_schedule || {},
            },
            futureAppointments,
            financials,
            analytics,
            products: products.sort((a, b) => a.name.localeCompare(b.name))
        });

        const data = getDashboardData();
        const activeTabId = document.querySelector('.tab-button.active')?.dataset.tab || 'overview';

        populateAnalyticsTab(data.analytics);
        populateSchedulesTab(data.futureAppointments, handleEditAppointment, handleDeleteItem);
        populateFinanceTab(data.financials, handleAddFinancialEntry, handleDeleteItem);
        populateProductsTab(data.products, handleSaveProduct, handleDeleteItem);
        populateEmployeesTab(data.settings.professionals, data.settings.professionalSchedules, handleSaveEmployeesList, handleSaveEmployeeSchedule);
        populateGeneralSettingsTab(data.settings.general, handleSaveGeneralSettings);

        switchTab(activeTabId);

        if (lastUpdatedEl) lastUpdatedEl.textContent = `Última atualização: ${new Date().toLocaleTimeString('pt-BR')}`;

    } catch (error) {
        console.error("Falha ao atualizar a UI:", error);
        if (lastUpdatedEl) lastUpdatedEl.textContent = 'Erro ao carregar dados.';
        showNotification('Não foi possível carregar os dados do painel. Por favor, recarregue a página.', 'error');
    }
}

// --- 4. HANDLERS (Manipuladores de Eventos) ---

async function handleLogin(event) {
    event.preventDefault();
    const loginButton = document.getElementById('login-button');
    const loginErrorEl = document.getElementById('login-error');
    setButtonLoadingState(loginButton, 'A verificar...');
    loginErrorEl.textContent = '';
    const email = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const { error } = await api.signInUser(email, password);
    if (error) {
        showNotification('Email ou senha inválidos. Tente novamente.', 'error');
        restoreButtonState(loginButton, false, 'Entrar');
    } else {
        document.getElementById('login-screen').classList.add('hidden');
        document.getElementById('main-content').classList.remove('hidden');
        document.getElementById('main-content').classList.add('fade-in');
        await refreshUI();
    }
}

function handleEditAppointment(appointmentData) {
    const { settings } = getDashboardData();
    openEditModal(appointmentData, settings.professionals);
}

function handleDeleteItem(itemId, tableName) {
    openDeleteModal(itemId, tableName);
}

async function handleConfirmDelete() {
    const button = document.getElementById('confirm-delete');
    const itemId = document.getElementById('delete-item-id').value;
    const tableName = document.getElementById('delete-table-name').value;
    setButtonLoadingState(button, 'A excluir...');
    const { error } = await api.deleteItem(tableName, itemId);
    if (error) {
        showNotification('Ocorreu um erro ao excluir o item. Tente novamente.', 'error');
        restoreButtonState(button, false, 'Erro!');
    } else {
        showNotification('Item excluído com sucesso!', 'success');
        restoreButtonState(button, true, 'Excluído!');
        setTimeout(async () => {
            closeDeleteModal();
            await refreshUI();
        }, 1500);
    }
}

async function handleSaveAppointment(event) {
    event.preventDefault();
    const button = document.getElementById('save-edit-appointment');
    const appointmentId = document.getElementById('edit-appointment-id').value;
    
    const dateValue = JSON.parse(document.getElementById('edit-appointment-data-wrapper').dataset.selectedValue || 'null');
    const timeValue = JSON.parse(document.getElementById('edit-appointment-hora-wrapper').dataset.selectedValue || 'null');

    if (!dateValue || !timeValue) {
        showModalError('edit-appointment-modal', 'Por favor, selecione uma data e hora válidas.');
        return;
    }

    // [INÍCIO DA CORREÇÃO] Garante que o preço seja lido corretamente,
    // substituindo a vírgula por ponto antes de converter para número.
    const priceString = document.getElementById('edit-appointment-preco').value;
    const priceInCents = Math.round(parseFloat(priceString.replace(',', '.')) * 100) || 0;
    // [FIM DA CORREÇÃO]

    const updatedData = {
        client_name: document.getElementById('edit-appointment-nome').value,
        phone: document.getElementById('edit-appointment-telefone').value,
        appointment_datetime: `${dateValue}T${timeValue}:00`,
        service: document.getElementById('edit-appointment-servico').value,
        price: priceInCents,
        professional_name: JSON.parse(document.getElementById('edit-appointment-professional-wrapper').dataset.selectedValue),
    };

    setButtonLoadingState(button);
    const { error } = await api.updateAppointment(appointmentId, updatedData);
    if (error) {
        showNotification('Não foi possível salvar as alterações. Tente novamente.', 'error');
        restoreButtonState(button, false, 'Erro!');
    } else {
        showNotification('Agendamento atualizado com sucesso!', 'success');
        restoreButtonState(button, true, 'Salvo!');
        setTimeout(async () => {
            closeEditModal();
            await refreshUI();
        }, 1500);
    }
}

async function handleAddFinancialEntry(entryData) {
    const { error } = await api.addFinancialEntry(entryData); 
    if (error) {
        showNotification('Erro ao adicionar lançamento financeiro.', 'error');
        throw error;
    }
    showNotification('Lançamento adicionado com sucesso!', 'success');
    await refreshUI();
}

async function handleSaveProduct(productId, productData) {
    const { error } = productId 
        ? await api.updateProduct(productId, productData)
        : await api.addProduct(productData);

    if (error) {
        console.error("Erro ao salvar produto:", error.message);
        showNotification('Erro ao salvar o produto. Verifique os dados.', 'error');
        throw error;
    }
    showNotification('Produto salvo com sucesso!', 'success');
    await refreshUI();
}

async function handleSaveSettings(settingsObject, button) {
    setButtonLoadingState(button);
    const { settings } = getDashboardData();
    const { error } = await api.saveSettings(settingsObject, settings.id);
    if (error) {
        showNotification('As configurações não puderam ser salvas.', 'error');
        restoreButtonState(button, false, 'Erro!');
    } else {
        showNotification('Configurações salvas com sucesso!', 'success');
        restoreButtonState(button, true, 'Salvo!');
        await refreshUI();
    }
}

function handleSaveEmployeesList(list, button) {
    handleSaveSettings({ professionals: list }, button);
}

function handleSaveEmployeeSchedule(name, schedule, button) {
    const { settings } = getDashboardData();
    const updatedSchedules = { ...settings.professionalSchedules, [name]: schedule };
    handleSaveSettings({ professional_schedules: updatedSchedules }, button);
}

function handleSaveGeneralSettings(settings, button) {
    handleSaveSettings({ general_schedule: settings }, button);
}

// --- 5. INICIALIZAÇÃO DA APLICAÇÃO ---

function initializeApp() {
    setupMobileNav();
    
    document.getElementById('login-form').addEventListener('submit', handleLogin);
    document.querySelectorAll('.tab-button, .mobile-tab-button').forEach(button => {
        button.addEventListener('click', () => switchTab(button.dataset.tab));
    });
    
    document.getElementById('cancel-edit-appointment').addEventListener('click', closeEditModal);
    document.getElementById('edit-appointment-form').addEventListener('submit', handleSaveAppointment);
    document.getElementById('cancel-delete').addEventListener('click', closeDeleteModal);
    document.getElementById('confirm-delete').addEventListener('click', handleConfirmDelete);
    
    switchTab('overview');
}

document.addEventListener('DOMContentLoaded', initializeApp);
