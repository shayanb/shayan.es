### Experience

{% for c in site.data.index.careers -%}
- **{{ c.job }}, [{{ c.name }}]({{ c.link }})** ({{ c.date }}). {{ c.description | strip_newlines }}{% if c.achievements %} Achievements: {{ c.achievements | join: '; ' }}.{% endif %}
{% endfor %}

### Education and research

{% for e in site.data.index.education -%}
- **{{ e.name }}, {{ e.University | default: e.university }}** ({{ e.department }}, {{ e.date | strip }}). {% if e.descr_link %}[{{ e.descr }}]({{ e.descr_link }}){% else %}{{ e.descr }}{% endif %}
{% endfor %}

### Community and non-profit

{% for n in site.data.index.nonprofit -%}
{%- assign nd = n.date | strip_html | strip -%}
- **{{ n.job }}, [{{ n.name }}]({{ n.link }})** ({{ nd }}{% if n.date contains 'Until Now' %} present{% elsif n.date contains 'Paused' %} paused{% endif %})
{% endfor %}
