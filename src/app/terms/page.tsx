import Link from "next/link";
import { BUSINESS_ADDRESS, BUSINESS_CONTACT_EMAIL, BUSINESS_NAME, BUSINESS_TAX_ID } from "@/lib/legal/business";

export default function TermsPage() {
  return (
    <main lang="pt-PT" className="min-h-screen bg-sr-canvas px-4 py-8 text-sr-ink md:py-14">
      <article className="mx-auto max-w-3xl space-y-7 rounded-3xl border border-sr-line bg-sr-panel p-6 shadow-lg md:p-10">
        <Link href="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-sr-accent">← Voltar ao Shape Radar</Link>
        <header>
          <p className="text-xs font-bold uppercase tracking-widest text-sr-accent">Informação legal</p>
          <h1 className="mt-2 text-3xl font-bold">Termos e Condições</h1>
          <p className="mt-2 text-sm text-sr-muted">Shape Radar · Atualizado em 4 de dezembro de 2026</p>
        </header>
        <div className="space-y-7 text-sm leading-7 text-sr-muted [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-sr-ink">
          <section>
            <h2>1. Identificação do prestador</h2>
            <p>O serviço Shape Radar, disponível em shaperadar.com, é disponibilizado por <strong className="text-sr-ink">{BUSINESS_NAME}</strong>.</p>
            <p>Número de identificação fiscal: {BUSINESS_TAX_ID}. Morada profissional: {BUSINESS_ADDRESS}. Contacto: {BUSINESS_CONTACT_EMAIL}.</p>
          </section>
          <section>
            <h2>2. Objeto e acesso ao serviço</h2>
            <p>O Shape Radar disponibiliza ferramentas digitais de planeamento de exercício físico, sugestões de refeições e acompanhamento do progresso. A criação de conta permite guardar preferências e registos. O serviço destina-se a pessoas com idade igual ou superior a 18 anos.</p>
            <p>O utilizador deve fornecer informações corretas e manter as credenciais de acesso confidenciais. As recomendações de treino e nutrição são informativas e não substituem aconselhamento clínico individual.</p>
          </section>
          <section>
            <h2>3. Planos, preços e pagamento</h2>
            <p>As características do plano selecionado e o preço total são apresentados na página de adesão. Antes de aceitar pagamentos, o prestador deve confirmar os métodos aceites, a periodicidade de cobrança e quaisquer condições de renovação: [Métodos de pagamento e condições de renovação por confirmar].</p>
          </section>
          <section>
            <h2>4. Cancelamento, livre resolução e reembolsos</h2>
            <p>[Procedimento de cancelamento e data de produção de efeitos por confirmar.] Estas condições devem ser comunicadas ao utilizador antes da compra.</p>
            <p>Os direitos legais de livre resolução e de reembolso aplicáveis a contratos à distância mantêm-se nos termos da legislação em vigor. A página de adesão anuncia uma garantia comercial de reembolso de 30 dias. O procedimento dessa garantia deve ser confirmado pelo prestador antes de aceitar pagamentos: [Procedimento da garantia de 30 dias por confirmar].</p>
          </section>
          <section>
            <h2>5. Disponibilidade e utilização</h2>
            <p>O utilizador deve utilizar a plataforma de forma lícita e respeitar os direitos de terceiros. Podem ocorrer interrupções técnicas ou alterações necessárias à manutenção do serviço. Os direitos imperativos do consumidor mantêm-se aplicáveis.</p>
          </section>
          <section>
            <h2>6. Dados pessoais e contacto</h2>
            <p>O tratamento de dados pessoais é explicado na <Link href="/privacy" className="text-sr-accent underline">Política de Privacidade</Link>. Para questões relativas a estes termos, use o contacto indicado na secção 1.</p>
          </section>
        </div>
      </article>
    </main>
  );
}
