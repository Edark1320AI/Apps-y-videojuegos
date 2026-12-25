// Paleta de símbolos para insertar en el cursor.
export const SYMBOL_GROUPS = [
  { name: 'Griegas', items: [
    ['α', '\\alpha'], ['β', '\\beta'], ['γ', '\\gamma'], ['δ', '\\delta'],
    ['ε', '\\epsilon'], ['ζ', '\\zeta'], ['η', '\\eta'], ['θ', '\\theta'],
    ['λ', '\\lambda'], ['μ', '\\mu'], ['π', '\\pi'], ['ρ', '\\rho'],
    ['σ', '\\sigma'], ['τ', '\\tau'], ['φ', '\\phi'], ['χ', '\\chi'],
    ['ψ', '\\psi'], ['ω', '\\omega'], ['Γ', '\\Gamma'], ['Δ', '\\Delta'],
    ['Θ', '\\Theta'], ['Λ', '\\Lambda'], ['Π', '\\Pi'], ['Σ', '\\Sigma'],
    ['Φ', '\\Phi'], ['Ψ', '\\Psi'], ['Ω', '\\Omega'],
  ] },
  { name: 'Operadores', items: [
    ['±', '\\pm'], ['×', '\\times'], ['÷', '\\div'], ['·', '\\cdot'],
    ['≤', '\\leq'], ['≥', '\\geq'], ['≠', '\\neq'], ['≈', '\\approx'],
    ['≡', '\\equiv'], ['∼', '\\sim'], ['∝', '\\propto'], ['∞', '\\infty'],
    ['∂', '\\partial'], ['∇', '\\nabla'], ['√', '\\sqrt{}'], ['∑', '\\sum'],
    ['∏', '\\prod'], ['∫', '\\int'], ['∮', '\\oint'], ['lim', '\\lim'],
    ['°', '^\\circ'], ['%', '\\%'], ['$', '\\$'], ['&', '\\&'],
  ] },
  { name: 'Flechas', items: [
    ['→', '\\rightarrow'], ['←', '\\leftarrow'], ['↔', '\\leftrightarrow'],
    ['⇒', '\\Rightarrow'], ['⇐', '\\Leftarrow'], ['⇔', '\\Leftrightarrow'],
    ['↑', '\\uparrow'], ['↓', '\\downarrow'], ['↦', '\\mapsto'],
    ['⟶', '\\longrightarrow'], ['⟹', '\\Longrightarrow'],
  ] },
  { name: 'Conjuntos y lógica', items: [
    ['∈', '\\in'], ['∉', '\\notin'], ['⊂', '\\subset'], ['⊆', '\\subseteq'],
    ['⊃', '\\supset'], ['∪', '\\cup'], ['∩', '\\cap'], ['∅', '\\emptyset'],
    ['∀', '\\forall'], ['∃', '\\exists'], ['¬', '\\neg'], ['∧', '\\land'],
    ['∨', '\\lor'], ['ℝ', '\\mathbb{R}'], ['ℕ', '\\mathbb{N}'],
    ['ℤ', '\\mathbb{Z}'], ['ℚ', '\\mathbb{Q}'], ['ℂ', '\\mathbb{C}'],
  ] },
  { name: 'Texto y estructura', items: [
    ['—', '---'], ['–', '--'], ['«»', '«»'], ['“”', '``\'\''],
    ['…', '\\ldots'], ['•', '\\textbullet'], ['§', '\\S'], ['¶', '\\P'],
    ['©', '\\copyright'], ['†', '\\dag'], ['‡', '\\ddag'], ['✓', '\\checkmark'],
    ['★', '\\bigstar'], ['♥', '\\heartsuit'], ['♠', '\\spadesuit'],
  ] },
];
