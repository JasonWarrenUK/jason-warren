/**
 * Liveries: the borrowed looks of the other sites this one opens onto.
 *
 * The rule: a card that takes the visitor into a different aesthetic is
 * dressed as where it goes, not as the page it sits on. The Goblin Mode door
 * on / is paper and masking tape because Goblin Mode is; the Explainers room
 * on /gallery is printed paper and Fraunces because the explainers are.
 *
 * A link with no livery stays in this site's own look. Each livery's colours
 * live in tokens.css (`--color-goblin-*`, `--color-explainers-*`) so a change
 * on the destination's side is a one-block edit here; the card components
 * that wear them key their styles off `data-livery`.
 */
export type Livery = 'goblin-mode' | 'explainers';
