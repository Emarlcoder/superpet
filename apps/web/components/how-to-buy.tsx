export function HowToBuy({ standalone = false }: { standalone?: boolean }) {
  const Heading = standalone ? 'h1' : 'h2';
  return (
    <section className="home-how" id="como-comprar" aria-labelledby="how-title">
      <div>
        <Heading id="how-title" tabIndex={-1}>
          Tu pedido, así de simple
        </Heading>
        <p>Elegí lo que necesitan. El resto lo coordinamos juntos.</p>
      </div>
      <ol>
        <li>
          <strong>Armá tu carrito</strong>
          <span>Elegí productos y cantidades.</span>
        </li>
        <li>
          <strong>Coordiná por WhatsApp</strong>
          <span>Envianos el pedido desde el carrito.</span>
        </li>
        <li>
          <strong>Retirá o recibí en casa</strong>
          <span>Acordamos entrega y pago por chat.</span>
        </li>
      </ol>
    </section>
  );
}
