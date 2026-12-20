; Ámbitos, definiciones y referencias (resaltar usos, renombrar en el editor).

; ---------------------------------------------------------------- ámbitos
[
  (source_file)
  (function_definition)
  (constructor_definition)
  (property_definition)
  (operator_definition)
  (lambda)
  (block)
  (for_statement)
  (class_body)
] @local.scope

; ---------------------------------------------------------------- definiciones
(parameter name: (identifier) @local.definition.parameter)

(variable_declaration name: (identifier) @local.definition.var)
(const_declaration name: (identifier) @local.definition.constant)
(tweak_declaration name: (identifier) @local.definition.constant)

(for_statement left: (identifier) @local.definition.var)

(function_definition name: (identifier) @local.definition.function)
(extern_declaration name: (identifier) @local.definition.function)

(class_definition name: (identifier) @local.definition.type)
(struct_definition name: (identifier) @local.definition.type)
(interface_definition name: (identifier) @local.definition.type)
(enum_definition name: (identifier) @local.definition.type)
(type_alias name: (identifier) @local.definition.type)

(field_declaration name: (identifier) @local.definition.field)
(property_definition name: (identifier) @local.definition.field)
(enum_variant name: (identifier) @local.definition.constant)

(use_declaration alias: (identifier) @local.definition.import)
(use_declaration module: (dotted_name (identifier) @local.definition.import .))
(from_declaration name: (identifier) @local.definition.import)

; ---------------------------------------------------------------- referencias
(identifier) @local.reference
