'use strict';

const { parseFragment, serialize } = require('parse5');
const OpenCC = require('opencc-js');

function transform(html, convert) {
	if (!html.includes('<')) {
		return convert(html);
	}
	const fragment = parseFragment(html);
	function visit(node) {
		if (['code', 'pre', 'script', 'style'].includes(node.tagName)) {
			return;
		}
		for (const child of node.childNodes) {
			if (child.nodeName === '#text') {
				child.value = convert(child.value);
			} else if (child.childNodes) {
				visit(child);
			}
		}
	}
	visit(fragment);
	return serialize(fragment);
}

const converters = {
	simplified: OpenCC.Converter({ from: 't', to: 'cn' }),
	traditional: OpenCC.Converter({ from: 'cn', to: 't' }),
};
const fields = ['title', 'name', 'location', 'description', 'descriptionParsed', 'aboutmeParsed', 'signature', 'content'];
const children = ['categories', 'children', 'category', 'topics', 'posts', 'teaser', 'user'];

function convertFields(data, convert) {
	if (Array.isArray(data)) {
		return data.map(item => convertFields(item, convert));
	}
	if (!data || typeof data !== 'object') {
		return data;
	}
	const result = { ...data };
	for (const field of fields) {
		if (typeof data[field] === 'string' && /\p{Script=Han}/u.test(data[field])) {
			result[field] = transform(data[field], convert);
		}
	}
	for (const key of children) {
		if (data[key]) {
			result[key] = convertFields(data[key], convert);
		}
	}
	return result;
}

function converter(lang) {
	if (/^zh-(cn|hans|sg|my)$/i.test(lang)) {
		return converters.simplified;
	}
	if (/^zh-(tw|hant|hk|mo)$/i.test(lang)) {
		return converters.traditional;
	}
}

exports.render = async (payload) => {
	const { req, res, templateData } = payload;
	if (res.locals.isAdminPage || templateData.template?.name?.startsWith('account/edit')) {
		return payload;
	}
	const lang = req.query.lang || res.locals.config?.userLang || (await nodebb.require('./src/user').getSettings(req.uid)).userLang;
	const convert = converter(lang);
	if (convert) {
		payload.templateData = convertFields(templateData, convert);
		if (Array.isArray(templateData.breadcrumbs)) {
			payload.templateData.breadcrumbs = templateData.breadcrumbs.map(item => ({
				...item, text: typeof item.text === 'string' ? convert(item.text) : item.text,
			}));
		}
	}
	return payload;
};

exports.header = async (payload) => {
	const convert = converter(payload.res.locals.config?.userLang);
	const values = payload.templateData;
	if (convert && values?.browserTitle) {
		values.browserTitle = convert(values.browserTitle);
	}
	return payload;
};

exports.socket = async (data) => {
	const context = nodebb.require('./src/als').getStore();
	if (!context?.socket) {
		return data;
	}
	const convert = converter((await nodebb.require('./src/user').getSettings(context.uid)).userLang);
	return convert ? convertFields(data, convert) : data;
};
