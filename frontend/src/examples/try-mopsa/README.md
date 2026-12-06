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
- The other files are unchanged, except for whitespace.
