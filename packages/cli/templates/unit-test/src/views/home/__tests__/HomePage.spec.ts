// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import HomePage from '../HomePage.vue';

describe('HomePage', () => {
  it('点击按钮后计数加一', async () => {
    const wrapper = mount(HomePage);
    const button = wrapper.get('button');
    expect(button.text()).toContain('0');

    await button.trigger('click');

    expect(button.text()).toContain('1');
  });
});
