; Sangría automática (formato de nvim-treesitter). Lich usa 4 espacios por nivel.

; al pulsar Enter tras la cabecera de un bloque, la línea siguiente se indenta
[
  (function_definition)
  (class_definition)
  (struct_definition)
  (interface_definition)
  (enum_definition)
  (constructor_definition)
  (property_definition)
  (operator_definition)
  (test_declaration)
  (bench_declaration)
  (if_statement)
  (elif_clause)
  (else_clause)
  (while_statement)
  (loop_statement)
  (for_statement)
  (match_statement)
  (match_arm)
  (timer_statement)
  (repeat_statement)
] @indent.begin

((function_definition) @indent.begin (#set! indent.immediate 1))
((class_definition) @indent.begin (#set! indent.immediate 1))
((if_statement) @indent.begin (#set! indent.immediate 1))
((for_statement) @indent.begin (#set! indent.immediate 1))
((while_statement) @indent.begin (#set! indent.immediate 1))
((match_statement) @indent.begin (#set! indent.immediate 1))

; continuar dentro de paréntesis, listas y mapas alineando con la apertura
((parameters) @indent.align
  (#set! indent.open_delimiter "(")
  (#set! indent.close_delimiter ")"))

((arguments) @indent.align
  (#set! indent.open_delimiter "(")
  (#set! indent.close_delimiter ")"))

((list) @indent.align
  (#set! indent.open_delimiter "[")
  (#set! indent.close_delimiter "]"))

((map) @indent.align
  (#set! indent.open_delimiter "{")
  (#set! indent.close_delimiter "}"))

((parenthesized_expression) @indent.align
  (#set! indent.open_delimiter "(")
  (#set! indent.close_delimiter ")"))

; una línea que termina en operador continúa en la siguiente (a +\n    b)
(binary_expression) @indent.begin
(boolean_expression) @indent.begin

; elif / else vuelven al nivel del if
[
  (elif_clause)
  (else_clause)
] @indent.branch

; los cierres vuelven al nivel de la apertura
[
  ")"
  "]"
  "}"
] @indent.end @indent.branch

; tras return / break / continue la siguiente línea sale del bloque
[
  (return_statement)
  (break_statement)
  (continue_statement)
] @indent.dedent

(string) @indent.auto
(comment) @indent.auto
(ERROR) @indent.auto
