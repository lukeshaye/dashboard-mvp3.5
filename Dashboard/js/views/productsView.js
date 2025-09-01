/**
 * @file Renderiza o conteúdo da aba "Produtos".
 * @version 3.2 - Padronizado o campo de preço para `type="number"` para consistência
 * e melhor experiência do usuário em dispositivos móveis.
 * - Corrigido bug de localização que causava erro de cálculo ao inserir preços com vírgula.
 * - Adicionada validação de formulário robusta com feedback visual para o usuário.
 */

import { formatCurrency } from '../utils/formatters.js';
import { setButtonLoadingState, restoreButtonState } from '../utils/helpers.js';

// Armazena referências aos elementos do DOM para evitar seleções repetidas e melhorar o desempenho.
const SELECTORS = {
    FORM: '#product-form',
    FORM_TITLE: '#product-form-title',
    PRODUCT_ID: '#product-id',
    PRODUCT_NAME: '#product-name',
    PRODUCT_DESC: '#product-description',
    PRODUCT_PRICE: '#product-price',
    PRODUCT_IMAGE_URL: '#product-image-url',
    SUBMIT_BUTTON: '#save-product-button',
    CLEAR_BUTTON: '#clear-form-button',
    PRODUCT_LIST: '#product-list-container',
};

// Callbacks para as funções de salvar e deletar, passadas pelo main.js.
let onSaveCallback = null;
let onDeleteCallback = null;

/**
 * Exibe uma mensagem de erro abaixo de um campo de formulário e aplica um estilo de borda vermelha.
 * @param {HTMLElement} field - O elemento do input que falhou na validação.
 * @param {string} message - A mensagem de erro a ser exibida.
 */
function showFieldError(field, message) {
    clearFieldError(field); // Remove erros antigos antes de adicionar um novo.
    field.classList.add('border-red-500');
    const errorElement = document.createElement('p');
    errorElement.className = 'form-error-message text-red-500 text-xs mt-1';
    errorElement.textContent = message;
    // Insere a mensagem de erro logo após o campo.
    field.parentNode.insertBefore(errorElement, field.nextSibling);
}

/**
 * Limpa a mensagem de erro e o estilo de borda de um campo de formulário.
 * @param {HTMLElement} field - O elemento do input.
 */
function clearFieldError(field) {
    field.classList.remove('border-red-500');
    const parent = field.parentNode;
    const errorElement = parent.querySelector('.form-error-message');
    if (errorElement) {
        parent.removeChild(errorElement);
    }
}

/**
 * Valida os dados do formulário de produto.
 * @returns {object|null} Retorna um objeto com os dados validados ou null se a validação falhar.
 */
function validateAndGetFormData() {
    const form = document.querySelector(SELECTORS.FORM);
    const nameField = form.querySelector(SELECTORS.PRODUCT_NAME);
    const priceField = form.querySelector(SELECTORS.PRODUCT_PRICE);
    const imageUrlField = form.querySelector(SELECTORS.PRODUCT_IMAGE_URL);

    let isValid = true;

    // Validação do nome
    if (!nameField.value.trim()) {
        showFieldError(nameField, 'O nome do produto é obrigatório.');
        isValid = false;
    }

    // A validação continua a substituir vírgula por ponto por segurança,
    // embora o input type="number" ajude a padronizar a entrada.
    const priceString = priceField.value.replace(',', '.');
    const priceValue = parseFloat(priceString);
    
    if (isNaN(priceValue) || priceValue <= 0) {
        showFieldError(priceField, 'O preço deve ser um número maior que zero.');
        isValid = false;
    }

    // Validação da URL da imagem (opcional, mas se preenchida, deve ser válida)
    if (imageUrlField.value.trim()) {
        try {
            new URL(imageUrlField.value);
        } catch (_) {
            showFieldError(imageUrlField, 'Por favor, insira uma URL válida.');
            isValid = false;
        }
    }

    if (!isValid) {
        return null;
    }

    return {
        name: nameField.value.trim(),
        description: form.querySelector(SELECTORS.PRODUCT_DESC).value.trim(),
        // Converte o valor para centavos para evitar erros de ponto flutuante.
        price: Math.round(priceValue * 100),
        image_url: imageUrlField.value.trim(),
    };
}


/**
 * Renderiza a lista de produtos em formato de cartões.
 * @param {Array<object>} products - A lista de produtos a ser exibida.
 */
function renderProductList(products) {
    const container = document.querySelector(SELECTORS.PRODUCT_LIST);
    if (!container) return;

    if (products.length === 0) {
        container.innerHTML = '<p class="text-muted text-center col-span-full">Nenhum produto cadastrado ainda.</p>';
        return;
    }

    const fragment = document.createDocumentFragment();
    products.forEach(product => {
        const card = document.createElement('div');
        card.className = 'bg-interactive/80 rounded-lg overflow-hidden shadow-lg flex flex-col';
        card.dataset.productId = product.id;

        card.innerHTML = `
            <img src="${product.image_url || 'https://placehold.co/600x400/1F2937/9CA3AF?text=Sem+Imagem'}" 
                 alt="Imagem de ${product.name}" 
                 class="w-full h-48 object-cover"
                 onerror="this.onerror=null;this.src='https://placehold.co/600x400/1F2937/9CA3AF?text=Imagem+Inválida';">
            <div class="p-4 flex flex-col flex-grow">
                <h3 class="text-lg font-bold text-white truncate" title="${product.name}"></h3>
                <p class="text-muted text-sm mt-1 flex-grow"></p>
                <p class="text-primary font-semibold text-xl mt-3"></p>
            </div>
            <div class="bg-card p-3 flex justify-end gap-2">
                <button class="edit-product-btn text-sm bg-yellow-500/20 hover:bg-yellow-500/40 text-yellow-300 font-semibold py-1.5 px-3 rounded-md transition-all">Editar</button>
                <button class="delete-product-btn text-sm bg-red-500/20 hover:bg-red-500/40 text-red-400 font-semibold py-1.5 px-3 rounded-md transition-all">Excluir</button>
            </div>
        `;
        
        card.querySelector('h3').textContent = product.name;
        card.querySelector('p.text-muted').textContent = product.description || 'Sem descrição.';
        card.querySelector('p.text-primary').textContent = formatCurrency(product.price);
        card.querySelector('.edit-product-btn').dataset.product = JSON.stringify(product);

        fragment.appendChild(card);
    });

    container.innerHTML = '';
    container.appendChild(fragment);
}

/**
 * Preenche o formulário com os dados de um produto para edição.
 * @param {object} product - O objeto do produto a ser editado.
 */
function populateFormForEdit(product) {
    const form = document.querySelector(SELECTORS.FORM);
    if (!form) return;

    document.querySelector(SELECTORS.FORM_TITLE).textContent = 'Editar Produto';
    document.querySelector(SELECTORS.SUBMIT_BUTTON).textContent = 'Salvar Alterações';
    form.querySelector(SELECTORS.PRODUCT_ID).value = product.id;
    form.querySelector(SELECTORS.PRODUCT_NAME).value = product.name;
    form.querySelector(SELECTORS.PRODUCT_DESC).value = product.description;
    
    const priceInReais = (product.price || 0) / 100;
    // O campo de input numérico espera um ponto, não uma vírgula.
    form.querySelector(SELECTORS.PRODUCT_PRICE).value = priceInReais.toFixed(2);
    
    form.querySelector(SELECTORS.PRODUCT_IMAGE_URL).value = product.image_url;
    form.querySelector(SELECTORS.PRODUCT_NAME).focus();
}

/**
 * Limpa o formulário, redefinindo-o para o modo de adição e removendo mensagens de erro.
 */
function clearForm() {
    const form = document.querySelector(SELECTORS.FORM);
    if (!form) return;

    document.querySelector(SELECTORS.FORM_TITLE).textContent = 'Adicionar Novo Produto';
    document.querySelector(SELECTORS.SUBMIT_BUTTON).textContent = 'Adicionar Produto';
    form.reset();
    form.querySelector(SELECTORS.PRODUCT_ID).value = '';

    form.querySelectorAll('input, textarea').forEach(clearFieldError);
}

/**
 * Configura os event listeners para o formulário e a lista de produtos.
 */
function setupEventListeners() {
    const form = document.querySelector(SELECTORS.FORM);
    const clearButton = document.querySelector(SELECTORS.CLEAR_BUTTON);
    const productList = document.querySelector(SELECTORS.PRODUCT_LIST);

    form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const button = e.target.querySelector(SELECTORS.SUBMIT_BUTTON);
        
        form.querySelectorAll('input, textarea').forEach(clearFieldError);
        
        const productData = validateAndGetFormData();
        if (!productData) {
            return;
        }

        const productId = e.target.querySelector(SELECTORS.PRODUCT_ID).value;

        setButtonLoadingState(button);
        try {
            if (onSaveCallback) {
                await onSaveCallback(productId, productData);
            }
            restoreButtonState(button, true, 'Salvo!');
            clearForm();
        } catch (error) {
            console.error("Erro ao salvar produto:", error);
            restoreButtonState(button, false, 'Erro!');
            showFieldError(button, 'Ocorreu um erro no servidor. Tente novamente.');
        }
    });

    clearButton?.addEventListener('click', clearForm);

    productList?.addEventListener('click', (e) => {
        const target = e.target;
        const productCard = target.closest('[data-product-id]');
        if (!productCard) return;

        const productId = productCard.dataset.productId;

        if (target.classList.contains('edit-product-btn')) {
            const productData = JSON.parse(target.dataset.product);
            populateFormForEdit(productData);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        if (target.classList.contains('delete-product-btn')) {
            if (onDeleteCallback) {
                onDeleteCallback(productId, 'products');
            }
        }
    });
}

/**
 * Função principal que renderiza a aba de produtos e inicializa seus componentes.
 * @param {Array<object>} products - A lista de produtos do banco de dados.
 * @param {Function} onSave - A função a ser chamada ao salvar um produto.
 * @param {Function} onDelete - A função a ser chamada ao excluir um produto.
 */
export function populateProductsTab(products = [], onSave, onDelete) {
    const container = document.getElementById('products-tab');
    if (!container) return;

    onSaveCallback = onSave;
    onDeleteCallback = onDelete;

    if (!container.innerHTML) {
        container.innerHTML = `
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <!-- Coluna do Formulário -->
                <div class="lg:col-span-1">
                    <div class="bg-card p-6 rounded-lg shadow-lg sticky top-8">
                        <h2 id="product-form-title" class="text-2xl font-semibold mb-4 text-primary">Adicionar Novo Produto</h2>
                        <form id="product-form" class="space-y-4" novalidate>
                            <input type="hidden" id="product-id">
                            <div>
                                <label for="product-name" class="block text-sm font-medium text-muted">Nome do Produto</label>
                                <input type="text" id="product-name" class="mt-1 bg-interactive border border-main rounded-md p-2 w-full text-white transition-colors focus:border-primary focus:ring-primary">
                            </div>
                            <div>
                                <label for="product-description" class="block text-sm font-medium text-muted">Descrição</label>
                                <textarea id="product-description" rows="3" class="mt-1 bg-interactive border border-main rounded-md p-2 w-full text-white transition-colors focus:border-primary focus:ring-primary"></textarea>
                            </div>
                            <div>
                                <label for="product-price" class="block text-sm font-medium text-muted">Preço (R$)</label>
                                <!-- [INÍCIO DA MELHORIA] Alterado type="text" para type="number" -->
                                <input type="number" step="0.01" id="product-price" placeholder="Ex: 19.99" class="mt-1 bg-interactive border border-main rounded-md p-2 w-full text-white transition-colors focus:border-primary focus:ring-primary">
                                <!-- [FIM DA MELHORIA] -->
                            </div>
                            <div>
                                <label for="product-image-url" class="block text-sm font-medium text-muted">URL da Imagem</label>
                                <input type="url" id="product-image-url" placeholder="https://exemplo.com/imagem.png" class="mt-1 bg-interactive border border-main rounded-md p-2 w-full text-white transition-colors focus:border-primary focus:ring-primary">
                            </div>
                            <div class="flex gap-4 pt-2">
                                <button type="submit" id="save-product-button" class="w-full bg-success hover:opacity-90 text-white font-bold py-2 px-4 rounded-lg transition-all">Adicionar Produto</button>
                                <button type="button" id="clear-form-button" class="w-full bg-interactive hover:bg-interactive-hover text-white font-bold py-2 px-4 rounded-lg transition-all">Limpar</button>
                            </div>
                        </form>
                    </div>
                </div>

                <!-- Coluna da Lista de Produtos -->
                <div class="lg:col-span-2">
                    <div id="product-list-container" class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <!-- Os cartões de produto serão inseridos aqui pelo JavaScript -->
                    </div>
                </div>
            </div>
        `;
        setupEventListeners();
    }

    renderProductList(products);
}
