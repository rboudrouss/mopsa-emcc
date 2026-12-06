These examples come from [Try-Mopsa](https://try-mopsa.rmonat.fr/), by Raphaël Monat
(`examples/universal/web` and `examples/python/web` of
[rmonat/mopsa-web](https://gitlab.com/rmonat/mopsa-web) at commit `450800048`), and
are distributed, like Mopsa's examples, under the
[Creative Commons Attribution-ShareAlike 4.0 International License](https://creativecommons.org/licenses/by-sa/4.0/).

Changes from Try-Mopsa:

- `loop_break0.u` and `loop_break1.u`: the final assertion added.
- `max.u`: the call to `max` moved out of the declaration of `r`, which Mopsa
  does not analyze, and the two assertions added.
- `string-length.json` and `string-length-relational.json` are Try-Mopsa's
  configurations of these names, without the `universal.lang.builtins` domain,
  which upstream Mopsa does not have.
- `str_dot_at_end.c`, `str_conc_loop.c` and `str_conc_loop2.c` are C translations
  of the Universal examples of the same names, which rely on string operations of
  Try-Mopsa that upstream Mopsa does not have. Each keeps its program, and the
  question becomes the one C asks, whether the accesses stay inside the arrays.
  The string length domain of upstream Mopsa answers it. The two loops are
  bounded to fit in 64 bytes, and `str_conc_loop2.c` copies `s` into `t` before
  appending it, as C cannot append a string to itself.
- `str_alphabet.u` and `str_alphabet2.u` are not translated. In C the first has
  nothing to show, as each byte of the array has its own interval. The second
  needs a relation between each character and its index, which no domain of
  upstream Mopsa keeps.
- The other files are unchanged, except for whitespace.
