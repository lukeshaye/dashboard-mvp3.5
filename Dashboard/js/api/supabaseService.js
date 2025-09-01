/**
 * @file Centraliza toda a comunicação com o Supabase.
 * @version 3.0 - Código refatorado para maior clareza, consistência e robustez.
 * - Adicionados comentários detalhados sobre o modelo de segurança (RLS).
 * - Padronizado o retorno de todas as funções para { data, error }.
 * - Melhorada a gestão de erros na busca inicial de dados.
 */

// --- 1. CONFIGURAÇÃO E INICIALIZAÇÃO DO CLIENTE SUPABASE ---

/**
 * @important NOTA DE SEGURANÇA
 * A chave SUPABASE_ANON_KEY é uma chave pública (anon key) e foi projetada para ser
 * exposta no código do cliente (front-end).
 *
 * A segurança da sua aplicação NÃO depende de esconder esta chave. Ela depende
 * inteiramente da ativação e da correta configuração das Políticas de Segurança
 * em Nível de Linha (Row Level Security - RLS) no seu painel do Supabase.
 *
 * Com o RLS ativo, esta chave só permitirá as ações (leitura, escrita, exclusão)
 * que as suas políticas de segurança autorizarem para um utilizador autenticado.
 */
const SUPABASE_URL = 'https://ynruynbfigrjcpvkxuff.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlucnV5bmJmaWdyamNwdmt4dWZmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTUwMzM2MzEsImV4cCI6MjA3MDYwOTYzMX0.8XpnJK3ukVBVfKJ7rquVP-NTcyiWaSZzKA-UD6XCMUE';
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);


// --- 2. FUNÇÕES DE AUTENTICAÇÃO ---

/**
 * Realiza o login do utilizador com email e senha.
 * @param {string} email - O email do utilizador.
 * @param {string} password - A senha do utilizador.
 * @returns {Promise<{data: object|null, error: object|null}>} O resultado da operação de login.
 */
export async function signInUser(email, password) {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    return { data, error };
}


// --- 3. FUNÇÕES DE BUSCA DE DADOS (READ) ---

/**
 * Busca todos os dados essenciais para o dashboard de uma só vez para otimizar o carregamento.
 * @returns {Promise<{data: object|null, error: object|null}>} Um objeto contendo os dados das tabelas ou um erro.
 */
export async function fetchAllDashboardData() {
    try {
        const [settingsResult, appointmentsResult, financialResult, productsResult] = await Promise.all([
            supabaseClient.from('settings').select('*').single(),
            supabaseClient.from('appointments').select('*'),
            supabaseClient.from('financial_entries').select('*'),
            supabaseClient.from('products').select('*')
        ]);

        // Verifica erros em cada uma das buscas
        const results = [settingsResult, appointmentsResult, financialResult, productsResult];
        for (const result of results) {
            // O Supabase retorna um erro para .single() se não encontrar registos.
            // Ignoramos o erro 'PGRST116' (zero rows) para as configurações.
            if (result.error && result.error.code !== 'PGRST116') {
                throw result.error;
            }
        }

        const data = {
            settings: settingsResult.data || {}, // Retorna um objeto vazio se não houver configurações
            appointments: appointmentsResult.data || [],
            financialEntries: financialResult.data || [],
            products: productsResult.data || []
        };
        
        return { data, error: null };

    } catch (error) {
        console.error("Erro ao buscar dados do Supabase:", error);
        return { data: null, error };
    }
}


// --- 4. FUNÇÕES DE MODIFICAÇÃO DE DADOS (CREATE, UPDATE, DELETE) ---

/**
 * Atualiza um agendamento existente.
 * @param {string} appointmentId - O ID do agendamento a ser atualizado.
 * @param {object} updatedData - Um objeto com os campos a serem atualizados.
 * @returns {Promise<{data: object|null, error: object|null}>} O resultado da operação.
 */
export async function updateAppointment(appointmentId, updatedData) {
    const { data, error } = await supabaseClient
        .from('appointments')
        .update(updatedData)
        .eq('id', appointmentId)
        .select()
        .single();
    return { data, error };
}

/**
 * Adiciona um novo lançamento financeiro (receita ou despesa).
 * @param {object} entryData - Os dados do novo lançamento.
 * @returns {Promise<{data: object|null, error: object|null}>} O resultado da operação.
 */
export async function addFinancialEntry(entryData) {
    const { data, error } = await supabaseClient
        .from('financial_entries')
        .insert(entryData)
        .select()
        .single();
    return { data, error };
}

/**
 * Adiciona um novo produto.
 * @param {object} productData - Os dados do novo produto.
 * @returns {Promise<{data: object|null, error: object|null}>} O resultado da operação.
 */
export async function addProduct(productData) {
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) return { data: null, error: { message: "Utilizador não autenticado." } };

    const dataToInsert = { ...productData, user_id: user.id };
    const { data, error } = await supabaseClient
        .from('products')
        .insert(dataToInsert)
        .select()
        .single();
    return { data, error };
}

/**
 * Atualiza um produto existente.
 * @param {string} productId - O ID do produto a ser atualizado.
 * @param {object} updatedData - Um objeto com os campos a serem atualizados.
 * @returns {Promise<{data: object|null, error: object|null}>} O resultado da operação.
 */
export async function updateProduct(productId, updatedData) {
    const { data, error } = await supabaseClient
        .from('products')
        .update(updatedData)
        .eq('id', productId)
        .select()
        .single();
    return { data, error };
}

/**
 * Salva (insere ou atualiza) as configurações do utilizador.
 * @param {object} settingsData - O objeto de configurações a ser salvo.
 * @param {string} existingSettingsId - O ID da linha de configurações existente, se houver.
 * @returns {Promise<{data: object|null, error: object|null}>} O resultado da operação.
 */
export async function saveSettings(settingsData, existingSettingsId) {
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) return { data: null, error: { message: "Utilizador não autenticado." } };

    const dataToUpsert = {
        ...settingsData,
        id: existingSettingsId, // Passa o ID para garantir o update
        user_id: user.id,
    };

    const { data, error } = await supabaseClient
        .from('settings')
        .upsert(dataToUpsert, { onConflict: 'user_id' })
        .select()
        .single();
    return { data, error };
}

/**
 * Deleta um item de uma tabela específica.
 * @param {string} tableName - O nome da tabela.
 * @param {string} itemId - O ID do item a ser deletado.
 * @returns {Promise<{data: object|null, error: object|null}>} O resultado da operação.
 */
export async function deleteItem(tableName, itemId) {
    const { data, error } = await supabaseClient
        .from(tableName)
        .delete()
        .eq('id', itemId);
    return { data, error };
}
