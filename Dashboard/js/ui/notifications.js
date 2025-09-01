/**
 * @file Módulo para exibir notificações (toasts) na interface do usuário.
 * Centraliza a criação de feedback visual para sucesso, erro ou informação.
 * @version 1.0
 */

/**
 * Exibe uma notificação na tela.
 * A função cria dinamicamente o elemento da notificação, o anexa ao DOM,
 * gerencia as animações de entrada e saída, e o remove após um tempo.
 *
 * @param {string} message - A mensagem a ser exibida na notificação.
 * @param {string} [type='error'] - O tipo de notificação. Aceita 'success' ou 'error'.
 * @param {number} [duration=5000] - A duração em milissegundos que a notificação ficará visível.
 */
export function showNotification(message, type = 'error', duration = 5000) {
    // Tenta encontrar o container de notificações no DOM.
    const notificationContainer = document.getElementById('notification-container');
    
    // Se o container não existir, exibe um erro no console para o desenvolvedor.
    // Isso evita que a aplicação quebre se o HTML não for configurado corretamente.
    if (!notificationContainer) {
        console.error("O elemento #notification-container não foi encontrado no DOM. A notificação não pode ser exibida.");
        return;
    }

    // Cria o elemento principal da notificação.
    const notification = document.createElement('div');
    // Adiciona as classes CSS base e a classe específica do tipo (success/error).
    notification.className = `notification notification-${type}`;

    // --- Ícones SVG para cada tipo de notificação ---
    const successIcon = `
        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>`;

    const errorIcon = `
        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>`;

    // Monta o HTML interno da notificação, inserindo o ícone correto.
    notification.innerHTML = `
        <div class="notification-icon">
            ${type === 'success' ? successIcon : errorIcon}
        </div>
        <p class="notification-message">${message}</p>
        <button class="notification-close-btn" aria-label="Fechar notificação">&times;</button>
    `;

    // Adiciona a nova notificação ao container no DOM.
    notificationContainer.appendChild(notification);

    // --- Lógica de Animação e Remoção ---

    // Força a animação de entrada (fade in e slide in).
    // Usar requestAnimationFrame garante que o navegador tenha tempo de renderizar o elemento
    // antes de aplicar a classe 'show', permitindo que a transição CSS ocorra.
    requestAnimationFrame(() => {
        notification.classList.add('show');
    });

    // Função para remover a notificação com uma animação de saída.
    const removeNotification = () => {
        notification.classList.remove('show');
        // Adiciona um listener para o final da transição. Quando a animação de saída
        // (duração de 300ms definida no CSS) terminar, o elemento é removido do DOM.
        notification.addEventListener('transitionend', () => {
            notification.remove();
        }, { once: true }); // { once: true } garante que o listener seja removido após ser executado.
    };

    // Configura um timer para remover a notificação automaticamente após a duração especificada.
    const timeoutId = setTimeout(removeNotification, duration);

    // Adiciona um event listener ao botão de fechar.
    notification.querySelector('.notification-close-btn').addEventListener('click', () => {
        clearTimeout(timeoutId); // Cancela a remoção automática se o usuário fechar manualmente.
        removeNotification();
    });
}
