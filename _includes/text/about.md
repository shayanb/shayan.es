{%- assign a = site.data.index.about -%}
{% for s in a.story %}{% for t in s.text %}
{{ t | strip_newlines | replace: 'href="/', 'href="SITEURL/' | replace: 'SITEURL', site.url | replace: ' target="_blank"', '' }}
{% endfor %}{% endfor %}
{% if a.next.text %}
**{{ a.next.label | default: 'Next' }}:** {{ a.next.text }}
{% endif %}

### Journey highlights

{% for h in a.highlights -%}
- **{{ h.years }}: {{ h.title }}.** {{ h.text }}
{% endfor %}
{% for g in a.groups %}
### {{ g.title }}

{% for i in g.items -%}
- **{{ i.title }}:** {{ i.text }}
{% endfor %}
{% endfor %}
{% if site.data.services.services.size > 0 %}
### {{ site.data.services.title }}

{% include text/services.md %}
{% endif %}
