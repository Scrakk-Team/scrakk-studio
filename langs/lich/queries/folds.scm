; Zonas que se pueden plegar.
[
  (function_definition)
  (class_definition)
  (struct_definition)
  (interface_definition)
  (enum_definition)
  (extern_declaration)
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
  (parameters)
  (arguments)
  (list)
  (map)
  (string)
] @fold

; varias líneas `use` seguidas se pliegan juntas
[
  (use_declaration)
  (from_declaration)
]+ @fold
