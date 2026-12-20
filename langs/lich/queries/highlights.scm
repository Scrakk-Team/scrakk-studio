; Resaltado de Lich. Nombres de captura estándar (nvim-treesitter / Helix / Zed /
; Scrakk): un editor que no conozca "@keyword.conditional" usa "@keyword".
; El orden importa: las reglas más específicas van al final y ganan.

; ---------------------------------------------------------------- nombres
(identifier) @variable

((identifier) @type
  (#match? @type "^[A-Z][a-z0-9]"))

((identifier) @constant
  (#match? @constant "^[A-Z][A-Z0-9_]+$"))

((identifier) @variable.builtin
  (#any-of? @variable.builtin "self" "super" "result"))

(parameter
  name: (identifier) @variable.parameter)

(keyword_argument
  name: (identifier) @variable.parameter)

(field_identifier) @variable.member

(field_declaration
  name: (identifier) @variable.member)

(enum_variant
  name: (identifier) @constant)

(enum_shorthand
  name: (identifier) @constant)

; ---------------------------------------------------------------- tipos
(type_identifier) @type

((type_identifier) @type.builtin
  (#any-of? @type.builtin
    "i8" "i16" "i32" "i64" "u8" "u16" "u32" "u64" "f32" "f64" "int" "uint" "float"
    "byte" "bool" "str" "cstr" "void" "usize" "isize" "List" "Map" "Array" "Ptr"))

(qualified_type
  module: (identifier) @module
  name: (identifier) @type)

(class_definition name: (identifier) @type.definition)
(struct_definition name: (identifier) @type.definition)
(interface_definition name: (identifier) @type.definition)
(enum_definition name: (identifier) @type.definition)
(type_alias name: (identifier) @type.definition)
(extern_declaration "struct" name: (identifier) @type.definition)

; ---------------------------------------------------------------- funciones
(function_definition name: (identifier) @function)
(extern_declaration "fn" name: (identifier) @function)

(class_body (function_definition name: (identifier) @function.method))
(interface_body (function_definition name: (identifier) @function.method))
(property_definition name: (identifier) @property)

(constructor_definition kind: _ @constructor)

(call function: (identifier) @function.call)
(call function: (member_access field: (field_identifier) @function.method.call))
(safe_access field: (field_identifier) @function.method.call arguments: (arguments))

((call function: (identifier) @constructor)
  (#match? @constructor "^[A-Z]"))

((call function: (identifier) @function.builtin)
  (#any-of? @function.builtin
    "print" "write" "eprint" "assert" "assert_eq" "todo" "panic" "min" "max" "abs" "clamp"
    "free" "len" "chr" "dbg" "list" "map" "to_json" "from_json" "input"))

; módulos:  use math as m   ·   m.sqrt(2)
(use_declaration module: (dotted_name (identifier) @module))
(use_declaration alias: (identifier) @module)
(from_declaration module: (dotted_name (identifier) @module))

(attribute "@" @attribute name: (identifier) @attribute)
(modifier) @keyword.modifier

; ---------------------------------------------------------------- literales
(integer) @number
(float) @number.float
[(true) (false)] @boolean
(nil) @constant.builtin
(char) @character

(string) @string
(escape_sequence) @string.escape
(escape_interpolation) @string.escape
(format_specifier) @string.special

(interpolation
  "{" @punctuation.special
  "}" @punctuation.special) @none

(dollar_interpolation "$(" @punctuation.special ")" @punctuation.special)
(dollar_path) @variable

(test_declaration name: (string) @string.special)
(bench_declaration name: (string) @string.special)
(native_directive path: (string) @string.special.path)

; ---------------------------------------------------------------- comentarios
(comment) @comment @spell

((comment) @comment.documentation
  (#match? @comment.documentation "^##"))

((comment) @comment.todo
  (#match? @comment.todo "(TODO|POR HACER|FIXME|ARREGLAR)"))

; ---------------------------------------------------------------- palabras clave
[
  "fn"
  "op"
  "prop"
] @keyword.function

[
  "class"
  "struct"
  "interface"
  "enum"
  "type"
] @keyword.type

[
  "let"
  "var"
  "const"
  "auto"
  "tweak"
] @keyword

[
  "if"
  "elif"
  "else"
  "match"
] @keyword.conditional

[
  "for"
  "while"
  "loop"
  "repeat"
  "every"
  "after"
  "by"
  "break"
  "continue"
] @keyword.repeat

[
  "return"
] @keyword.return

[
  "use"
  "from"
  "as"
] @keyword.import

(cast "as" @keyword.operator)

[
  "extern"
  "link"
  "cinclude"
  "csource"
] @keyword.directive

[
  "pub"
  "private"
  "priv"
  "abstract"
  "init"
  "deinit"
  "is"
  "extends"
  "implements"
] @keyword.modifier

(base_list "is" @keyword.modifier)

[
  "defer"
  "swap"
  "new"
  "sizeof"
  "test"
  "bench"
] @keyword

[
  "requires"
  "ensures"
] @keyword.debug

[
  "and"
  "or"
  "not"
  "in"
  "then"
] @keyword.operator

(is_expression "is" @keyword.operator)

(wildcard) @character.special

; ---------------------------------------------------------------- operadores y signos
[
  "+" "-" "*" "/" "%" "**"
  "=" "+=" "-=" "*=" "/=" "%=" "**=" "&=" "|=" "^=" "<<=" ">>="
  "==" "!=" "<" ">" "<=" ">="
  "&" "|" "^" "~" "<<" ">>"
  "??" "?." "|>" "->" "=>" ".." "..="
] @operator

(variadic) @operator

[
  "(" ")"
  "[" "]"
  "{" "}"
] @punctuation.bracket

[
  ","
  "."
  ":"
  ";"
] @punctuation.delimiter
