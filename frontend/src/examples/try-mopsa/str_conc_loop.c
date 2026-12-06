#include <stdlib.h>
#include <string.h>

int main(void) {
  char s[64] = "a";
  char t[] = "def";
  while (strlen(s) < 60) {
    if (rand() % 2)
      strcat(s, "b");
    else
      strcat(s, "c");
    if (rand() % 2)
      break;
  }
  strcat(s, t);
  return 0;
}
