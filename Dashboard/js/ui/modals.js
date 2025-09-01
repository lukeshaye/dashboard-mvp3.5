/**
 * @file Gerencia a exibição e o comportamento dos modais da aplicação.
 * @version 5.1 - Corrigida a formatação do preço no modal de edição para usar vírgula,
 * garantindo consistência com o formato de moeda brasileiro e evitando erros de interpretação.
 * - Adicionada a função para resetar o estado do botão de exclusão a cada abertura.
 */

// A função createCustomInput é importada de outro módulo para criar os seletores.
import { createCustomInput } from '../components/customInputs.js';

/**
 * Controla a visibilidade e animação de um modal.
 * @param {string} modalId - O ID do elemento do modal.
 * @param {boolean} show - `true` para mostrar, `false` para esconder.
 */
function toggleModal(modalId, show) {
    const modal = document.getElementById(modalId);
    if (!modal) {
        console.error(`Modal com ID "${modalId}" não encontrado.`);
        return;
    }

    if (show) {
        modal.style.display = 'flex'; // Usa flex para centralizar
        // Força o navegador a registrar o 'display' antes de adicionar a classe de animação
        requestAnimationFrame(() => {
            modal.classList.add('open');
        });
    } else {
        modal.classList.remove('open');
        // Aguarda a animação de fade-out terminar antes de esconder o elemento
        modal.addEventListener('transitionend', () => {
            modal.style.display = 'none';
        }, { once: true });
    }
}

/**
 * Exibe ou oculta uma mensagem de erro dentro de um modal específico.
 * @param {string} modalId - O ID do modal onde o erro será exibido.
 * @param {string} message - A mensagem de erro. Se vazia, oculta a mensagem.
 */
export function showModalError(modalId, message) {
    const modal = document.getElementById(modalId);
    if (!modal) return;

    let errorElement = modal.querySelector('.modal-error-message');
    if (!errorElement) {
        errorElement = document.createElement('p');
        errorElement.className = 'modal-error-message text-red-500 text-sm mt-4 text-center h-4';
        const form = modal.querySelector('form');
        if (form) {
            // Insere o elemento de erro antes dos botões de ação do formulário
            const formActions = form.querySelector('.flex.justify-end');
            if (formActions) {
                formActions.parentNode.insertBefore(errorElement, formActions);
            } else {
                form.appendChild(errorElement);
            }
        }
    }
    errorElement.textContent = message || '';
}


/**
 * Abre e popula o modal de edição de agendamento.
 * @param {object} appointment - O objeto com os dados do agendamento.
 * @param {string[]} professionals - Uma lista com os nomes dos profissionais disponíveis.
 */
export function openEditModal(appointment, professionals) {
    const modalId = 'edit-appointment-modal';
    
    const professionalOptions = [
        { value: '', label: 'N/A' },
        ...professionals.map(p => ({ value: p, label: p }))
    ];

    // Popula os inputs customizados com os dados do agendamento
    createCustomInput('select', document.getElementById('edit-appointment-professional-wrapper'), professionalOptions, appointment.professional);
    createCustomInput('date', document.getElementById('edit-appointment-data-wrapper'), null, appointment.data);
    createCustomInput('time', document.getElementById('edit-appointment-hora-wrapper'), null, appointment.hora);

    // Preenche os campos de texto padrão
    document.getElementById('edit-appointment-id').value = appointment.id;
    document.getElementById('edit-appointment-nome').value = appointment.nome;
    document.getElementById('edit-appointment-telefone').value = appointment.telefone;
    document.getElementById('edit-appointment-servico').value = appointment.servico;

    // [INÍCIO DA CORREÇÃO] Formata o preço para o padrão brasileiro (com vírgula)
    // Converte o preço de centavos (ex: 2550) para o formato decimal (ex: 25.50)
    const priceInReais = (appointment.preco || 0) / 100;
    // Substitui o ponto por vírgula para consistência da interface do utilizador.
    document.getElementById('edit-appointment-preco').value = priceInReais.toFixed(2).replace('.', ',');
    // [FIM DA CORREÇÃO]

    // Limpa qualquer mensagem de erro anterior e exibe o modal
    showModalError(modalId, '');
    toggleModal(modalId, true);
}

/**
 * Abre o modal de confirmação de exclusão e reseta o estado do botão.
 * @param {string} itemId - O ID do item a ser excluído.
 * @param {string} tableName - O nome da tabela de onde o item será excluído.
 */
export function openDeleteModal(itemId, tableName) {
    const modalId = 'delete-confirm-modal';
    document.getElementById('delete-item-id').value = itemId;
    document.getElementById('delete-table-name').value = tableName;
    
    const confirmButton = document.getElementById('confirm-delete');
    if(confirmButton) {
        confirmButton.disabled = false;
        confirmButton.innerHTML = 'Excluir';
    }

    toggleModal(modalId, true);
}

/**
 * Fecha o modal de edição de agendamento.
 */
export function closeEditModal() {
    toggleModal('edit-appointment-modal', false);
}

/**
 * Fecha o modal de confirmação de exclusão.
 */
export function closeDeleteModal() {
    toggleModal('delete-confirm-modal', false);
}
