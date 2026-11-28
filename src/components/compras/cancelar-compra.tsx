"use client";

import { useActionState, useState, type FormEvent } from "react";
import { Aviso, MensagemDeCampo } from "@/components/acesso/campos";
import { classeDoCampo } from "@/components/ui/classes";
import { DialogoDeConfirmacao, useConfirmacaoDoEnvio } from "@/components/ui/confirmacao";
import { enviarSemReiniciar } from "@/components/ui/envio";
import { classeDoBotao } from "@/components/ui/estilos";
import type { ErrosDeCampo } from "@/lib/auth/validacao";
import { acaoCancelarCompra } from "@/lib/compras/acoes";
import { CANCELAMENTO_DA_COMPRA_INICIAL } from "@/lib/compras/servicos";
import { MAX_MOTIVO_CANCELAMENTO, validarCancelamentoDaCompra } from "@/lib/dominio/compras";

/**
 * Cancelar a compra (SPEC-027, 5.7): o motivo, obrigatório, e a confirmação, porque não se desfaz. O
 * primeiro envio só abre a confirmação; o confirmado vai pela transição, para o motivo não sumir quando o
 * servidor recusa (por exemplo, o saldo de um produto já não cobre a quantidade da compra).
 */
export function CancelarCompra({ compraId, numero }: { compraId: string; numero: number }) {
  const [estado, executar, enviando] = useActionState(acaoCancelarCompra, CANCELAMENTO_DA_COMPRA_INICIAL);
  const [locais, setLocais] = useState<ErrosDeCampo | null>(null);
  const [visto, setVisto] = useState(estado);
  const confirmacao = useConfirmacaoDoEnvio();
  if (estado !== visto) {
    setVisto(estado);
    setLocais(null);
  }
  const erros = locais ?? (estado.status === "erro" ? (estado.erros ?? {}) : {});

  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    const v = validarCancelamentoDaCompra({ motivo: String(new FormData(e.currentTarget).get("motivo") ?? "") });
    if (!v.ok) {
      e.preventDefault();
      setLocais(v.erros);
      return;
    }
    confirmacao.aoEnviar(e);
    if (!e.isDefaultPrevented()) enviarSemReiniciar(e, executar);
  }

  return (
    <form onSubmit={aoEnviar} noValidate className="space-y-4">
      <DialogoDeConfirmacao
        aberto={confirmacao.aberto}
        aoMudar={confirmacao.setAberto}
        titulo={`Cancelar a compra nº ${numero}?`}
        descricao="Esta ação não pode ser desfeita. A compra continua na lista, como cancelada."
        confirmar="Cancelar compra"
        aoConfirmar={confirmacao.confirmar}
      />
      <input type="hidden" name="compraId" value={compraId} />
      {estado.status === "erro" && estado.mensagem && <Aviso tipo="erro">{estado.mensagem}</Aviso>}
      <div>
        <label htmlFor="motivo" className="mb-1.5 block text-sm font-medium text-foreground">
          Motivo
        </label>
        <input
          id="motivo"
          name="motivo"
          maxLength={MAX_MOTIVO_CANCELAMENTO}
          placeholder="Ex.: compra registrada em dobro"
          autoComplete="off"
          onChange={() => erros.motivo && setLocais({ ...erros, motivo: undefined })}
          aria-invalid={erros.motivo ? true : undefined}
          aria-describedby={erros.motivo ? "motivo-erro" : undefined}
          className={classeDoCampo(erros.motivo)}
        />
        <MensagemDeCampo id="motivo-erro" erro={erros.motivo} />
      </div>
      <button type="submit" disabled={enviando} className={classeDoBotao("perigo")}>
        {enviando ? "Cancelando…" : `Cancelar a compra nº ${numero}`}
      </button>
    </form>
  );
}
