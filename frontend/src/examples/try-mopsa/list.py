# From Try-Mopsa (Raphaël Monat), CC BY-SA 4.0.
import random

j = random.randint(10, 20)
l = []
for i in range(j):
    l.append(i)
print()
assert(len(l) == j)
