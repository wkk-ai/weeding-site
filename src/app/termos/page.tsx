import Link from "next/link";

export default function TermosPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <Link href="/" className="text-sm text-wine/60 hover:text-wine">
        Voltar para o início
      </Link>
      <h1 className="mt-6 font-display text-3xl text-wine">Termos de Uso</h1>
      <div className="prose mt-8 space-y-4 text-wine/80">
        <p>
          Ao usar o NossoCasamento, você concorda com estes termos. Com o serviço, o casal cria o site do casamento, recebe confirmações de presença e monta a lista de presentes.
        </p>
        <h2 className="font-semibold text-wine">Planos e pagamentos</h2>
        <p>
          Os planos pagos têm cobrança única. A taxa sobre os presentes depende do plano: 3,29% no Grátis, 2,49% no Essencial e 1,99% no Completo. Os pagamentos por PIX ou cartão são processados pelo Asaas.
        </p>
        <h2 className="font-semibold text-wine">Hospedagem</h2>
        <p>
          No plano grátis, o site fica no ar por 6 meses depois de publicado. Nos planos pagos, por 12 meses. O arquivo permanente custa R$ 39,90.
        </p>
        <h2 className="font-semibold text-wine">Reembolso</h2>
        <p>Os planos pagos podem ser cancelados com reembolso em até 14 dias depois da compra.</p>
      </div>
    </div>
  );
}
