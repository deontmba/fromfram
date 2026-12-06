/** Joins the truthy class names: clsx(styles.tag, isActive && styles.tagActive). */
export function clsx(...tokens: Array<string | false | null | undefined>) {
  return tokens.filter(Boolean).join(" ");
}
