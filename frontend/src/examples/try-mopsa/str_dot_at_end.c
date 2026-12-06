#include <stdio.h>
#include <string.h>

int main(void) {
  char word[32];
  char s[64] = "a";
  if (fgets(word, sizeof word, stdin) != NULL)
    strncat(s, word, sizeof word);
  s[strlen(s) - 1] = '.';
  return 0;
}
