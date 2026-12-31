{% for p in site.data.index.apps -%}
- **{% if p.website and p.website != '' %}[{{ p.name }}]({{ p.website }}){% else %}{{ p.name }}{% endif %}** ({{ p.platform }}{% if p.year %}, {{ p.year }}{% endif %}): {{ p.short_description }}. {{ p.description | strip_html | normalize_whitespace }}{% if p.github and p.github != '' %} [Source]({{ p.github }}).{% endif %}{% for m in p.links %} [{{ m.name }}]({{ m.link }}).{% endfor %}
{% endfor %}
