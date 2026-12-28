{% for t in site.data.index.teaching -%}
- **{% if t.website %}[{{ t.name }}]({{ t.website }}){% else %}{{ t.name }}{% endif %}** ({{ t.role }}, {{ t.institution }}, {% if t.terms %}{{ t.terms | join: ' and ' }}{% else %}{{ t.term | default: t.year }}{% endif %}{% if t.level %}, {{ t.level }}{% endif %}{% if t.credits %}, {{ t.credits }}{% endif %}{% if t.online %}, online{% endif %}). {{ t.descr | strip_html | normalize_whitespace }}{% if t.modules %} Modules: {{ t.modules | join: '; ' }}.{% endif %}
{% endfor %}
