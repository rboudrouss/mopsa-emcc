# From Try-Mopsa (Raphaël Monat), CC BY-SA 4.0.
import random

j = random.randint(10, 20)

for i in range(0, j, 2):
    pass

print(i, j)
assert(j - 2 <= i \
   and i <= j - 1)
