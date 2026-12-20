; Objetos de texto (seleccionar/mover "la función", "el parámetro", "la clase"…).
; Formato de nvim-treesitter-textobjects; también lo usan Helix y Scrakk.

(function_definition) @function.outer
(function_definition body: (_) @function.inner)
(constructor_definition) @function.outer
(constructor_definition body: (_) @function.inner)
(property_definition) @function.outer
(property_definition body: (_) @function.inner)
(operator_definition) @function.outer
(operator_definition body: (_) @function.inner)
(lambda) @function.outer
(lambda body: (_) @function.inner)

(class_definition) @class.outer
(class_definition body: (class_body) @class.inner)
(struct_definition) @class.outer
(struct_definition body: (class_body) @class.inner)
(interface_definition) @class.outer
(interface_definition body: (interface_body) @class.inner)
(enum_definition) @class.outer
(enum_definition body: (enum_body) @class.inner)

(test_declaration) @test.outer
(test_declaration body: (_) @test.inner)
(bench_declaration) @test.outer

(parameters
  "," @_start
  .
  (parameter) @parameter.inner
  (#make-range! "parameter.outer" @_start @parameter.inner))
(parameters
  .
  (parameter) @parameter.inner
  .
  ","? @_end
  (#make-range! "parameter.outer" @parameter.inner @_end))
(parameter) @parameter.inner

(arguments
  (_) @parameter.inner)

[
  (if_statement)
  (match_statement)
] @conditional.outer
(if_statement body: (_) @conditional.inner)
(match_arm) @conditional.inner

[
  (for_statement)
  (while_statement)
  (loop_statement)
  (repeat_statement)
  (timer_statement)
] @loop.outer
(for_statement body: (_) @loop.inner)
(while_statement body: (_) @loop.inner)
(loop_statement body: (_) @loop.inner)
(repeat_statement body: (_) @loop.inner)

(call) @call.outer
(call arguments: (arguments . "(" . (_) @_s (_)? @_e . ")" .
  (#make-range! "call.inner" @_s @_e)))

(block) @block.inner
(return_statement (_)? @return.inner) @return.outer
(assignment) @assignment.outer
(assignment left: (_) @assignment.lhs right: (_) @assignment.rhs @assignment.inner)
(variable_declaration value: (_) @assignment.rhs) @assignment.outer

(comment) @comment.outer
(string) @string.outer
(integer) @number.inner
(float) @number.inner

(_statement) @statement.outer
