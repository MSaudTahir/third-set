import { CardBack, FlatCard } from './Card.jsx';

// Hidden drawings of the cards that may be about to fly, for the flights to copy.
export default function Stencils({ ids }) {
  return (
    <div id="flight-stencils" aria-hidden="true">
      {ids.map((id) => <FlatCard key={id} id={id} />)}
      <div data-stencil-back><CardBack /></div>
    </div>
  );
}
