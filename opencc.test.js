'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const text = require('./opencc');

test('OpenCC converts display text without changing source data, user names or link targets', async () => {
	const templateData = {
		title: '宝可梦',
		posts: [{ content: '<a href="/宝可梦">宝可梦</a><code>龙</code>', user: { username: '梦' } }],
	};
	const { templateData: result } = await text.render({
		req: { query: { lang: 'zh-TW' } }, res: { locals: {} }, templateData,
	});
	assert.equal(result.title, '寶可夢');
	assert.equal(result.posts[0].content, '<a href="/宝可梦">寶可夢</a><code>龙</code>');
	assert.equal(result.posts[0].user.username, '梦');
	assert.equal(templateData.title, '宝可梦');
});
