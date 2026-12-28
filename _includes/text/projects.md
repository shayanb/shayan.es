{%- assign rows = site.data.index.projects | sort: 'priority' -%}
{% for p in rows -%}
- **{% if p.website and p.website != '' %}[{{ p.name }}]({{ p.website }}){% else %}{{ p.name }}{% endif %}** ({% if p.start_year and p.end_year and p.start_year != p.end_year %}{{ p.start_year }} to {{ p.end_year }}{% else %}{{ p.year }}{% endif %}{% if p.status %}, {{ p.status }}{% endif %}). {{ p.descr | strip_html | normalize_whitespace }}{% if p.github and p.github != '' %} [Source]({{ p.github }}).{% endif %}{% for m in p.media %} [{{ m.name }}]({{ m.link }}).{% endfor %}
{% endfor %}
