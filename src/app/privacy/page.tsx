import Link from "next/link";
import { BUSINESS_ADDRESS, BUSINESS_CONTACT_EMAIL, BUSINESS_NAME } from "@/lib/legal/business";

export default function PrivacyPage() {
  return (
    <main lang="pt-PT" className="min-h-screen bg-sr-canvas px-4 py-8 text-sr-ink md:py-14">
      <article className="mx-auto max-w-3xl space-y-7 rounded-3xl border border-sr-line bg-sr-panel p-6 shadow-lg md:p-10">
        <Link href="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-sr-accent">← Voltar ao Shape Radar</Link>
        <header>
          <p className="text-xs font-bold uppercase tracking-widest text-sr-accent">Proteção de dados</p>
          <h1 className="mt-2 text-3xl font-bold">Política de Privacidade</h1>
          <p className="mt-2 text-sm text-sr-muted">Shape Radar · Atualizada em 4 de dezembro de 2026</p>
        </header>
        <div className="space-y-7 text-sm leading-7 text-sr-muted [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-sr-ink">
          <section>
            <h2>1. Responsável pelo tratamento</h2>
            <p>O responsável pelo tratamento dos dados pessoais recolhidos no Shape Radar é <strong className="text-sr-ink">{BUSINESS_NAME}</strong>. Morada profissional: {BUSINESS_ADDRESS}. Contacto para questões de privacidade e exercício de direitos: {BUSINESS_CONTACT_EMAIL}.</p>
          </section>
          <section>
            <h2>2. Dados tratados</h2>
            <p>Consoante a utilização do serviço, são tratados dados de identificação e contacto, dados de conta, respostas ao questionário, objetivos de treino, registos de exercícios e progresso, preferências alimentares e, quando fornecidos, fotografias e informação sobre lesões, limitações físicas ou alergias. A informação de pagamento é tratada pelo prestador de pagamentos escolhido quando a funcionalidade estiver ativa.</p>
          </section>
          <section>
            <h2>3. Finalidades e fundamentos</h2>
            <p>Os dados necessários à criação da conta e à prestação das funcionalidades solicitadas são usados para executar o serviço. Os dados necessários à segurança da plataforma são tratados para proteger contas e prevenir utilizações indevidas. Os dados exigidos por obrigações fiscais ou legais são tratados para cumprir essas obrigações quando aplicável.</p>
            <p>O questionário solicita consentimento explícito para guardar o histórico de lesões e restrições físicas e adaptar as recomendações de treino. Esse consentimento pode ser retirado nas definições de perfil, sem afetar a licitude do tratamento anterior à retirada. [Confirmar o fundamento e o tratamento de outros dados sensíveis, incluindo alergias, antes do lançamento dos pagamentos.]</p>
          </section>
          <section>
            <h2>4. Destinatários e transferências</h2>
            <p>Os dados podem ser acedidos por prestadores técnicos necessários à autenticação, alojamento, armazenamento, envio de comunicações e, quando ativado, processamento de pagamentos, de acordo com as respetivas funções. A lista de subcontratantes, as localizações de tratamento e as eventuais garantias para transferências internacionais devem ser completadas pelo responsável: [Subcontratantes, países e garantias por confirmar].</p>
          </section>
          <section>
            <h2>5. Conservação e segurança</h2>
            <p>Os dados são conservados enquanto forem necessários às finalidades indicadas ou durante os prazos legais aplicáveis. Os prazos concretos por categoria devem ser confirmados: [Prazos de conservação por confirmar]. A plataforma utiliza medidas técnicas de controlo de acesso e proteção de contas.</p>
          </section>
          <section>
            <h2>6. Direitos do titular</h2>
            <p>O titular pode solicitar acesso, retificação, apagamento, limitação, portabilidade ou oposição quando estes direitos sejam aplicáveis. Pode também retirar o consentimento relativo aos dados de saúde. Para apresentar um pedido, use o contacto da secção 1. Pode apresentar reclamação à Comissão Nacional de Proteção de Dados em <a href="https://www.cnpd.pt/" className="text-sr-accent underline">cnpd.pt</a>.</p>
          </section>
          <section>
            <h2>7. Armazenamento no dispositivo</h2>
            <p>O serviço utiliza armazenamento local e identificadores técnicos necessários para manter a sessão, preferências de idioma e tema e progresso guardado no navegador. A disponibilidade destas funções pode depender das definições do dispositivo.</p>
          </section>
          <section>
            <h2>8. Alterações e termos</h2>
            <p>Esta política pode ser atualizada quando o serviço ou as práticas de tratamento mudarem. Consulte também os <Link href="/terms" className="text-sr-accent underline">Termos e Condições</Link>.</p>
          </section>
        </div>
      </article>
    </main>
  );
}
