// Thin adapter: shelf parts + BOM edges -> keifu family grammar.
// Pure function, no dependency. The shelf stays independent;
// keifu / holon / ohgi can read this shape as-is.
import type { Part, Edge } from './types.ts'

export function toKeifu(parts: Part[], edges: Edge[]) {
  return {
    nodes: parts.map((p) => ({ id: p.code, label: p.code, status: p.status })),
    edges: edges.map((e) => ({ from: e.parent, to: e.child, qty: e.qty })),
  }
}
export function lineageOf(code: string, edges: Edge[]) {
  return {
    parents: edges.filter((e) => e.child === code).map((e) => e.parent),
    children: edges.filter((e) => e.parent === code),
  }
}
