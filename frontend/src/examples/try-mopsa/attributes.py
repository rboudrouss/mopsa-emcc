# From Try-Mopsa (Raphaël Monat), CC BY-SA 4.0.
import random

class A: pass

a = A()
if random.randrange(2):
    a.x = 3
a.y = 4

c = a.x + a.y
a.x *= 3
