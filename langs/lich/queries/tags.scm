; Símbolos para el esquema del archivo, las migas de pan, "ir a símbolo" y
; los índices de código (formato de tree-sitter tags / GitHub).

(function_definition
  name: (identifier) @name) @definition.function

(class_body
  (function_definition
    name: (identifier) @name) @definition.method)

(interface_body
  (function_definition
    name: (identifier) @name) @definition.method)

(constructor_definition
  kind: _ @name) @definition.method

(property_definition
  name: (identifier) @name) @definition.method

(operator_definition
  operator: _ @name) @definition.method

(extern_declaration
  name: (identifier) @name) @definition.function

(class_definition
  name: (identifier) @name) @definition.class

(struct_definition
  name: (identifier) @name) @definition.struct

(interface_definition
  name: (identifier) @name) @definition.interface

(enum_definition
  name: (identifier) @name) @definition.enum

(type_alias
  name: (identifier) @name) @definition.type

(const_declaration
  name: (identifier) @name) @definition.constant

(source_file
  (variable_declaration
    name: (identifier) @name) @definition.variable)

(field_declaration
  name: (identifier) @name) @definition.field

(enum_variant
  name: (identifier) @name) @definition.constant

; `test "nombre"` y `bench "nombre"` aparecen en el esquema como funciones
(test_declaration
  name: (string (string_content) @name)) @definition.test

(bench_declaration
  name: (string (string_content) @name)) @definition.function

(use_declaration
  module: (dotted_name) @name) @reference.module

; ---------------------------------------------------------------- referencias
(call
  function: (identifier) @name) @reference.call

(call
  function: (member_access
    field: (field_identifier) @name)) @reference.call

(new_expression
  type: (type_identifier) @name) @reference.class

(base_list
  (type_identifier) @name) @reference.implementation
