#include <stdlib.h>
#include <string.h>

int main(void) {
  char s[64] = "ab";
  char t[64];
  while (2 * strlen(s) < sizeof s) {
    strncpy(t, s, sizeof t);
    strncat(s, t, sizeof t);
    if (rand() % 2)
      break;
  }
  s[strlen(s) - 1] = 'c';
  return 0;
}
