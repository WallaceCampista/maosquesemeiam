const { createApp } = Vue;

// Chave usada para guardar a simulação no navegador (continua lá ao reabrir o app)
const CHAVE_STORAGE = 'maos-que-semeiam';

function carregarEstadoSalvo() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_STORAGE)) || {};
  } catch {
    return {};
  }
}

createApp({
  data() {
    const salvo = carregarEstadoSalvo();

    return {
      menuAberto: false,
      online: navigator.onLine,
      eventoInstalacao: null,

      links: [
        { href: '#campanha', texto: 'Campanha' },
        { href: '#necessidades', texto: 'Necessidades' },
        { href: '#voluntarios', texto: 'Voluntários' },
        { href: '#contato', texto: 'Contato' }
      ],

      // ↓ dados do cenário A (ONG)
      doacoes: salvo.doacoes ?? 0,
      meta: 600,
      valorCesta: 60,
      agradecer: false, // Passo 4.2: botão de agradecimento

      itens: salvo.itens ?? [
        { id: 1, nome: 'Cestas básicas', prioridade: 'alta', ok: false },
        { id: 2, nome: 'Fraldas tamanho G', prioridade: 'alta', ok: false },
        { id: 3, nome: 'Material escolar', prioridade: 'média', ok: false },
        { id: 4, nome: 'Roupas infantis', prioridade: 'média', ok: false },
        { id: 5, nome: 'Produtos de higiene', prioridade: 'média', ok: false }
      ],

      voluntariosDoMes: 23,
      // { nome, telefone } depois da inscrição; null enquanto a pessoa não se inscreveu
      voluntario: salvo.voluntario ?? null,
      inscricaoCancelada: false,
      formulario: { nome: '', telefone: '' },
      tentouEnviar: false, // só mostra os erros depois da primeira tentativa
      turnos: [
        { dia: 'Sábado, das 9h às 12h', atividade: 'Separação e montagem das cestas' },
        { dia: 'Quarta, das 18h às 20h', atividade: 'Reforço escolar para crianças de 7 a 12 anos' },
        { dia: 'Último domingo do mês', atividade: 'Entrega das cestas nas casas' }
      ]
    };
  },

  computed: {
    totalCestas() {
      return this.meta / this.valorCesta;
    },
    cestasProntas() {
      return Math.floor(this.doacoes / this.valorCesta);
    },
    faltaParaMeta() {
      return Math.max(0, this.meta - this.doacoes);
    },
    resumoCampanha() {
      if (this.doacoes === 0) {
        return 'Nenhuma doação ainda. Com R$ 10 você já começa a encher a primeira cesta.';
      }
      if (this.doacoes >= this.meta) {
        return `Meta batida: ${this.totalCestas} cestas garantidas! O que passar disso vai para a campanha de dezembro.`;
      }
      if (this.cestasProntas === 0) {
        const falta = this.valorCesta - this.doacoes;
        return `Faltam ${this.formatar(falta)} para fechar a primeira cesta.`;
      }
      const cestas = this.cestasProntas === 1 ? '1 cesta' : `${this.cestasProntas} cestas`;
      return `Já dá para montar ${cestas}. Faltam ${this.formatar(this.faltaParaMeta)} para a meta.`;
    },
    itensArrecadados() {
      return this.itens.filter((item) => item.ok).length;
    },
    souVoluntario() {
      return this.voluntario !== null;
    },
    primeiroNome() {
      return this.voluntario ? this.voluntario.nome.split(' ')[0] : '';
    },
    totalVoluntarios() {
      return this.voluntariosDoMes + (this.souVoluntario ? 1 : 0);
    },
    erroNome() {
      if (!this.tentouEnviar) return '';
      return this.formulario.nome.trim().length < 3 ? 'Digite seu nome (pelo menos 3 letras).' : '';
    },
    erroTelefone() {
      if (!this.tentouEnviar) return '';
      const digitos = this.formulario.telefone.replace(/\D/g, '').length;
      return digitos === 10 || digitos === 11 ? '' : 'Digite o telefone com DDD, como (21) 99999-9999.';
    },
    podeInstalar() {
      return this.eventoInstalacao !== null;
    }
  },

  methods: {
    doar(valor) {
      this.doacoes += valor;
    },
    zerar() {
      this.doacoes = 0;
      this.agradecer = false;
    },
    // Quanto da cesta "n" já está cheia (0 = vazia, 1 = cheia)
    preenchimento(n) {
      const fracao = (this.doacoes - (n - 1) * this.valorCesta) / this.valorCesta;
      return Math.min(1, Math.max(0, fracao));
    },
    formatar(valor) {
      return valor.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        maximumFractionDigits: 0
      });
    },
    salvar() {
      localStorage.setItem(
        CHAVE_STORAGE,
        JSON.stringify({
          doacoes: this.doacoes,
          itens: this.itens,
          voluntario: this.voluntario
        })
      );
    },

    // ↓ inscrição de voluntário (modal)
    abrirInscricao() {
      this.formulario = { nome: '', telefone: '' };
      this.tentouEnviar = false;
      this.inscricaoCancelada = false;
      this.$refs.dialogo.showModal();
    },
    fecharInscricao() {
      this.$refs.dialogo.close();
    },
    // Clique no fundo escuro (fora do formulário) também fecha
    fecharSeClicouFora(evento) {
      if (evento.target === this.$refs.dialogo) this.fecharInscricao();
    },
    aoFecharInscricao() {
      // Devolve o foco ao botão que abriu o modal (agora "Cancelar inscrição", se confirmou)
      this.$refs.botaoVoluntario.focus();
    },
    confirmarInscricao() {
      this.tentouEnviar = true;
      if (this.erroNome) return this.$refs.campoNome.focus();
      if (this.erroTelefone) return this.$refs.campoTelefone.focus();

      this.voluntario = {
        nome: this.formulario.nome.trim().replace(/\s+/g, ' '),
        telefone: this.formulario.telefone
      };
      this.fecharInscricao();
    },
    cancelarInscricao() {
      this.voluntario = null;
      this.inscricaoCancelada = true;
    },
    // Formata enquanto digita: (21) 9999-9999 ou (21) 99999-9999
    formatarTelefone(texto) {
      const d = texto.replace(/\D/g, '').slice(0, 11);
      if (d.length === 0) return '';
      if (d.length <= 2) return `(${d}`;
      if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
      if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
      return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    },
    mascararTelefone(evento) {
      const formatado = this.formatarTelefone(evento.target.value);
      evento.target.value = formatado; // garante que letras digitadas somem do campo
      this.formulario.telefone = formatado;
    },
    atualizarConexao() {
      this.online = navigator.onLine;
    },
    async instalar() {
      this.eventoInstalacao.prompt();
      await this.eventoInstalacao.userChoice;
      this.eventoInstalacao = null;
    }
  },

  watch: {
    doacoes: 'salvar',
    voluntario: 'salvar',
    itens: { handler: 'salvar', deep: true }
  },

  mounted() {
    window.addEventListener('online', this.atualizarConexao);
    window.addEventListener('offline', this.atualizarConexao);

    // Botão "Instalar app": aparece quando o navegador permite instalar a PWA
    window.addEventListener('beforeinstallprompt', (evento) => {
      evento.preventDefault();
      this.eventoInstalacao = evento;
    });
    window.addEventListener('appinstalled', () => {
      this.eventoInstalacao = null;
    });
  }
}).mount('#app');
