; Otros lenguajes dentro de Lich.

; Comentarios: resalta TODO, FIXME, NOTE… con la gramática "comment".
((comment) @injection.content
  (#set! injection.language "comment"))

; SQL dentro de las consultas de la librería `sql`:
;   db.exec("CREATE TABLE ...")   db.query("SELECT ...")   db.value("SELECT ...")
(call
  function: (member_access
    field: (field_identifier) @_fn)
  arguments: (arguments
    .
    (string
      (string_content) @injection.content))
  (#any-of? @_fn "exec" "query" "value" "query_one" "prepare")
  (#set! injection.language "sql")
  (#set! injection.combined))

; Expresiones regulares:  text.match(r"...")  re.compile("...")
(call
  function: (member_access
    field: (field_identifier) @_fn)
  arguments: (arguments
    .
    (string
      (string_content) @injection.content))
  (#any-of? @_fn "regex" "matches" "find_all" "compile")
  (#set! injection.language "regex"))

; JSON escrito a mano:  json.parse("""{ ... }""")
(call
  function: (member_access
    object: (identifier) @_mod
    field: (field_identifier) @_fn)
  arguments: (arguments
    .
    (string
      (string_content) @injection.content))
  (#eq? @_mod "json")
  (#eq? @_fn "parse")
  (#set! injection.language "json"))

; Código Python ejecutado desde Lich:  python.run("""...""")  python.eval("...")
(call
  function: (member_access
    object: (identifier) @_mod
    field: (field_identifier) @_fn)
  arguments: (arguments
    .
    (string
      (string_content) @injection.content))
  (#any-of? @_mod "python" "py")
  (#any-of? @_fn "run" "eval" "exec")
  (#set! injection.language "python")
  (#set! injection.combined))
