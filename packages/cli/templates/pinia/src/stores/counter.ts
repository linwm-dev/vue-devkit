import { ref } from 'vue';
import { defineStore } from 'pinia';

/** 示例 Store：setup 写法，state 用 ref，action 用普通函数；组件中解构 state 需配合 storeToRefs。 */
export const useCounterStore = defineStore('counter', () => {
  const count = ref(0);

  const increment = () => {
    count.value += 1;
  };

  return { count, increment };
});
