<script setup lang="ts">
const { title } = defineProps<{
  /** 卡片标题。 */
  title: string;
}>();

defineSlots<{
  /** 卡片内容。 */
  default?: () => unknown;
}>();
</script>

<template>
  <section class="base-card">
    <h2 class="base-card__title">{{ title }}</h2>
    <slot />
  </section>
</template>

<style scoped lang="scss">
.base-card {
  padding: 16px;
  border: 1px solid currentColor;
  border-radius: 8px;

  &__title {
    margin: 0 0 8px;
    font-size: 16px;
  }
}
</style>
