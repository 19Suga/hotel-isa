type Props = {
  titulo: string
  valor: number
  cambiar: (valor: number) => void
  opcional?: boolean
  deshabilitada: boolean
}

export default function EscalaResena({ titulo, valor, cambiar, opcional, deshabilitada }: Props) {
  return (
    <fieldset className="resena-escala" disabled={deshabilitada}>
      <legend>{titulo}</legend>
      <div className="resena-opciones">
        {[1, 2, 3, 4, 5].map(nota => (
          <button type="button" key={nota} aria-label={`${titulo}: ${nota} de 5`} aria-pressed={valor === nota}
            onClick={() => cambiar(opcional && valor === nota ? 0 : nota)}>{nota}</button>
        ))}
      </div>
    </fieldset>
  )
}
